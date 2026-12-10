#import "AddToCalendar.h"
#import <EventKit/EventKit.h>
#import <EventKitUI/EventKitUI.h>
#import <React/RCTUtils.h>

static id optional(NSDictionary *dict, NSString *key)
{
  id value = dict[key];
  return value == NSNull.null ? nil : value;
}

static NSDate *dateFromMillis(NSNumber *millis)
{
  return [NSDate dateWithTimeIntervalSince1970:millis.doubleValue / 1000];
}

static EKRecurrenceRule *makeRecurrenceRule(NSDictionary *r)
{
  NSDictionary *frequencies = @{
    @"daily" : @(EKRecurrenceFrequencyDaily),
    @"weekly" : @(EKRecurrenceFrequencyWeekly),
    @"monthly" : @(EKRecurrenceFrequencyMonthly),
    @"yearly" : @(EKRecurrenceFrequencyYearly),
  };
  NSNumber *endDate = optional(r, @"endDate");
  NSNumber *occurrences = optional(r, @"occurrences");
  EKRecurrenceEnd *end = nil;
  if (endDate) {
    end = [EKRecurrenceEnd recurrenceEndWithEndDate:dateFromMillis(endDate)];
  } else if (occurrences) {
    end = [EKRecurrenceEnd recurrenceEndWithOccurrenceCount:occurrences.unsignedIntegerValue];
  }
  return [[EKRecurrenceRule alloc] initRecurrenceWithFrequency:(EKRecurrenceFrequency)[frequencies[r[@"frequency"]] integerValue]
                                                       interval:[optional(r, @"interval") integerValue] ?: 1
                                                            end:end];
}

static EKEvent *makeEvent(EKEventStore *store, NSDictionary *e)
{
  EKEvent *event = [EKEvent eventWithEventStore:store];
  event.title = e[@"title"];
  event.startDate = dateFromMillis(e[@"startDate"]);
  event.endDate = dateFromMillis(e[@"endDate"]);
  event.allDay = [optional(e, @"allDay") boolValue];
  NSString *timeZone = optional(e, @"timeZone");
  if (timeZone && !event.allDay) {
    event.timeZone = [NSTimeZone timeZoneWithName:timeZone];
  }
  event.location = optional(e, @"location");
  event.notes = optional(e, @"notes");
  NSString *url = optional(e, @"url");
  event.URL = url ? [NSURL URLWithString:url] : nil;
  for (NSNumber *minutes in optional(e, @"alarms")) {
    [event addAlarm:[EKAlarm alarmWithRelativeOffset:-minutes.doubleValue * 60]];
  }
  NSDictionary *recurrence = optional(e, @"recurrence");
  if (recurrence) {
    event.recurrenceRules = @[ makeRecurrenceRule(recurrence) ];
  }
  return event;
}

static BOOL canWriteEvents(void)
{
  EKAuthorizationStatus status = [EKEventStore authorizationStatusForEntityType:EKEntityTypeEvent];
  if (@available(iOS 17.0, *)) {
    return status == EKAuthorizationStatusWriteOnly || status == EKAuthorizationStatusFullAccess;
  }
  return status == EKAuthorizationStatusAuthorized;
}

static BOOL hasFullAccess(void)
{
  EKAuthorizationStatus status = [EKEventStore authorizationStatusForEntityType:EKEntityTypeEvent];
  if (@available(iOS 17.0, *)) {
    return status == EKAuthorizationStatusFullAccess;
  }
  return status == EKAuthorizationStatusAuthorized;
}

static NSString *hexColor(CGColorRef color)
{
  CGFloat red = 0, green = 0, blue = 0;
  [[UIColor colorWithCGColor:color] getRed:&red green:&green blue:&blue alpha:nil];
  return [NSString stringWithFormat:@"#%02lX%02lX%02lX", lround(red * 255), lround(green * 255),
                                    lround(blue * 255)];
}

@interface AddToCalendar () <EKEventEditViewDelegate>
@end

@implementation AddToCalendar {
  EKEventStore *_store;
  RCTPromiseResolveBlock _resolve;
}

- (EKEventStore *)store
{
  if (!_store) {
    _store = [EKEventStore new];
  }
  return _store;
}

- (void)presentEventEditor:(NSDictionary *)event
                   resolve:(RCTPromiseResolveBlock)resolve
                    reject:(RCTPromiseRejectBlock)reject
{
  EKEvent *calendarEvent = makeEvent(self.store, event);

  dispatch_async(dispatch_get_main_queue(), ^{
    if (self->_resolve) {
      reject(@"E_BUSY", @"An event editor is already presented", nil);
      return;
    }

    void (^present)(void) = ^{
      UIViewController *presenter = RCTPresentedViewController();
      if (!presenter) {
        reject(@"E_NO_VIEW_CONTROLLER", @"No view controller to present the editor", nil);
        return;
      }

      EKEventEditViewController *editor = [EKEventEditViewController new];
      editor.eventStore = self.store;
      editor.event = calendarEvent;
      editor.editViewDelegate = self;

      self->_resolve = resolve;
      [presenter presentViewController:editor animated:YES completion:nil];
    };

    if (@available(iOS 17.0, *)) {
      present();
      return;
    }
    [self.store requestAccessToEntityType:EKEntityTypeEvent
                               completion:^(BOOL granted, NSError *error) {
      dispatch_async(dispatch_get_main_queue(), ^{
        if (granted) {
          present();
        } else {
          reject(@"E_PERMISSION_DENIED", @"Calendar access denied", error);
        }
      });
    }];
  });
}

- (void)requestPermission:(NSString *)access
                  resolve:(RCTPromiseResolveBlock)resolve
                   reject:(RCTPromiseRejectBlock)reject
{
  void (^completion)(BOOL, NSError *) = ^(BOOL granted, NSError *error) {
    resolve(granted ? @"granted" : @"denied");
  };
  if (@available(iOS 17.0, *)) {
    if ([access isEqualToString:@"full"]) {
      [self.store requestFullAccessToEventsWithCompletion:completion];
    } else {
      [self.store requestWriteOnlyAccessToEventsWithCompletion:completion];
    }
  } else {
    [self.store requestAccessToEntityType:EKEntityTypeEvent completion:completion];
  }
}

- (void)getCalendars:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  if (!hasFullAccess()) {
    reject(@"E_PERMISSION_DENIED", @"Full calendar access is required", nil);
    return;
  }

  NSString *defaultId = self.store.defaultCalendarForNewEvents.calendarIdentifier;
  NSMutableArray *calendars = [NSMutableArray new];
  for (EKCalendar *calendar in [self.store calendarsForEntityType:EKEntityTypeEvent]) {
    if (!calendar.allowsContentModifications) {
      continue;
    }
    [calendars addObject:@{
      @"id" : calendar.calendarIdentifier,
      @"title" : calendar.title,
      @"color" : hexColor(calendar.CGColor),
      @"account" : calendar.source.title ?: @"",
      @"isDefault" : @([calendar.calendarIdentifier isEqualToString:defaultId]),
    }];
  }
  resolve(calendars);
}

- (void)addEvents:(NSArray *)events
       calendarId:(NSString *)calendarId
          resolve:(RCTPromiseResolveBlock)resolve
           reject:(RCTPromiseRejectBlock)reject
{
  if (!canWriteEvents()) {
    reject(@"E_PERMISSION_DENIED", @"Calendar access denied", nil);
    return;
  }

  EKCalendar *calendar = calendarId ? [self.store calendarWithIdentifier:calendarId]
                                    : self.store.defaultCalendarForNewEvents;
  if (calendarId && !calendar.allowsContentModifications) {
    reject(@"E_CALENDAR_NOT_FOUND", @"No writable calendar with this id", nil);
    return;
  }
  if (!calendar) {
    reject(@"E_NO_CALENDAR", @"No writable calendar", nil);
    return;
  }

  NSMutableArray<EKEvent *> *saved = [NSMutableArray new];
  for (NSDictionary *e in events) {
    EKEvent *event = makeEvent(self.store, e);
    event.calendar = calendar;

    NSError *error;
    if (![self.store saveEvent:event span:EKSpanThisEvent commit:NO error:&error]) {
      [self.store reset];
      reject(@"E_SAVE_FAILED", error.localizedDescription, error);
      return;
    }
    [saved addObject:event];
  }

  NSError *error;
  if (![self.store commit:&error]) {
    [self.store reset];
    reject(@"E_SAVE_FAILED", error.localizedDescription, error);
    return;
  }
  resolve([saved valueForKey:@"eventIdentifier"]);
}

- (void)removeEvents:(NSArray *)ids
              resolve:(RCTPromiseResolveBlock)resolve
               reject:(RCTPromiseRejectBlock)reject
{
  if (!hasFullAccess()) {
    reject(@"E_PERMISSION_DENIED", @"Full calendar access is required", nil);
    return;
  }

  for (NSString *eventId in ids) {
    EKEvent *event = [self.store eventWithIdentifier:eventId];
    if (!event) {
      continue;
    }
    // The first occurrence is returned, so future events cover the whole series.
    NSError *error;
    if (![self.store removeEvent:event span:EKSpanFutureEvents commit:NO error:&error]) {
      [self.store reset];
      reject(@"E_SAVE_FAILED", error.localizedDescription, error);
      return;
    }
  }

  NSError *error;
  if (![self.store commit:&error]) {
    [self.store reset];
    reject(@"E_SAVE_FAILED", error.localizedDescription, error);
    return;
  }
  resolve(nil);
}

- (void)eventEditViewController:(EKEventEditViewController *)controller
          didCompleteWithAction:(EKEventEditViewAction)action
{
  BOOL saved = action == EKEventEditViewActionSaved;
  NSMutableDictionary *result = [@{@"action" : saved ? @"saved" : @"canceled"} mutableCopy];
  if (saved && controller.event.eventIdentifier) {
    result[@"eventId"] = controller.event.eventIdentifier;
  }

  RCTPromiseResolveBlock resolve = _resolve;
  _resolve = nil;
  [controller dismissViewControllerAnimated:YES
                                 completion:^{
    resolve(result);
  }];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAddToCalendarSpecJSI>(params);
}

+ (NSString *)moduleName
{
  return @"AddToCalendar";
}

@end
