#import "AddToCalendar.h"
#import <EventKit/EventKit.h>
#import <EventKitUI/EventKitUI.h>
#import <React/RCTUtils.h>

@interface AddToCalendar () <EKEventEditViewDelegate>
@end

@implementation AddToCalendar {
  EKEventStore *_store;
  RCTPromiseResolveBlock _resolve;
}

- (void)presentEventEditor:(JS::NativeAddToCalendar::NativeEvent &)event
                   resolve:(RCTPromiseResolveBlock)resolve
                    reject:(RCTPromiseRejectBlock)reject
{
  NSString *title = event.title();
  NSDate *startDate = [NSDate dateWithTimeIntervalSince1970:event.startDate() / 1000];
  NSDate *endDate = [NSDate dateWithTimeIntervalSince1970:event.endDate() / 1000];
  BOOL allDay = event.allDay().value_or(false);
  NSString *location = event.location();
  NSString *notes = event.notes();
  NSString *url = event.url();

  dispatch_async(dispatch_get_main_queue(), ^{
    if (self->_resolve) {
      reject(@"E_BUSY", @"An event editor is already presented", nil);
      return;
    }
    if (!self->_store) {
      self->_store = [EKEventStore new];
    }

    void (^present)(void) = ^{
      UIViewController *presenter = RCTPresentedViewController();
      if (!presenter) {
        reject(@"E_NO_VIEW_CONTROLLER", @"No view controller to present the editor", nil);
        return;
      }

      EKEvent *calendarEvent = [EKEvent eventWithEventStore:self->_store];
      calendarEvent.title = title;
      calendarEvent.startDate = startDate;
      calendarEvent.endDate = endDate;
      calendarEvent.allDay = allDay;
      calendarEvent.location = location;
      calendarEvent.notes = notes;
      calendarEvent.URL = url ? [NSURL URLWithString:url] : nil;

      EKEventEditViewController *editor = [EKEventEditViewController new];
      editor.eventStore = self->_store;
      editor.event = calendarEvent;
      editor.editViewDelegate = self;

      self->_resolve = resolve;
      [presenter presentViewController:editor animated:YES completion:nil];
    };

    if (@available(iOS 17.0, *)) {
      present();
      return;
    }
    [self->_store requestAccessToEntityType:EKEntityTypeEvent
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
