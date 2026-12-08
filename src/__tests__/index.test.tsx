import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import NativeAddToCalendar from '../NativeAddToCalendar';
import { addEvents, presentEventEditor } from '../index';

jest.mock('../NativeAddToCalendar', () => ({
  __esModule: true,
  default: { presentEventEditor: jest.fn(), addEvents: jest.fn() },
}));

const mockPresentEventEditor = jest.mocked(
  NativeAddToCalendar.presentEventEditor
);
const mockAddEvents = jest.mocked(NativeAddToCalendar.addEvents);

describe('presentEventEditor', () => {
  beforeEach(() => {
    mockPresentEventEditor.mockReset();
    mockPresentEventEditor.mockResolvedValue({
      action: 'saved',
      eventId: '42',
    });
  });

  it('converts dates to timestamps', async () => {
    const result = await presentEventEditor({
      title: 'Meeting',
      startDate: '2026-12-24T10:00:00Z',
      endDate: new Date('2026-12-24T11:00:00Z'),
      location: 'Paris',
    });

    expect(mockPresentEventEditor).toHaveBeenCalledWith({
      title: 'Meeting',
      startDate: Date.parse('2026-12-24T10:00:00Z'),
      endDate: Date.parse('2026-12-24T11:00:00Z'),
      location: 'Paris',
    });
    expect(result).toEqual({ action: 'saved', eventId: '42' });
  });

  it('rejects invalid dates', async () => {
    await expect(
      presentEventEditor({ title: 'x', startDate: 'nope', endDate: new Date() })
    ).rejects.toThrow('Invalid startDate');
    expect(mockPresentEventEditor).not.toHaveBeenCalled();
  });

  it('passes alarms through', async () => {
    await presentEventEditor({
      title: 'x',
      startDate: '2026-12-24T10:00:00Z',
      endDate: '2026-12-24T11:00:00Z',
      alarms: [0, 30],
    });

    expect(mockPresentEventEditor).toHaveBeenCalledWith(
      expect.objectContaining({ alarms: [0, 30] })
    );
  });

  it('rejects negative alarms', async () => {
    await expect(
      presentEventEditor({
        title: 'x',
        startDate: new Date(),
        endDate: new Date(),
        alarms: [-5],
      })
    ).rejects.toThrow('alarms must be 0 or more minutes');
  });

  it('rejects an end date before the start date', async () => {
    await expect(
      presentEventEditor({
        title: 'x',
        startDate: '2026-12-24T11:00:00Z',
        endDate: '2026-12-24T10:00:00Z',
      })
    ).rejects.toThrow('endDate must be after startDate');
  });
});

describe('addEvents', () => {
  beforeEach(() => {
    mockAddEvents.mockReset();
    mockAddEvents.mockResolvedValue(['1', '2']);
  });

  it('converts every event and returns their ids', async () => {
    const ids = await addEvents([
      {
        title: 'A',
        startDate: '2026-12-24T10:00:00Z',
        endDate: '2026-12-24T11:00:00Z',
      },
      {
        title: 'B',
        startDate: '2026-12-25T10:00:00Z',
        endDate: '2026-12-25T11:00:00Z',
        allDay: true,
      },
    ]);

    expect(mockAddEvents).toHaveBeenCalledWith([
      {
        title: 'A',
        startDate: Date.parse('2026-12-24T10:00:00Z'),
        endDate: Date.parse('2026-12-24T11:00:00Z'),
      },
      {
        title: 'B',
        startDate: Date.parse('2026-12-25T10:00:00Z'),
        endDate: Date.parse('2026-12-25T11:00:00Z'),
        allDay: true,
      },
    ]);
    expect(ids).toEqual(['1', '2']);
  });

  it('saves nothing when one event is invalid', async () => {
    await expect(
      addEvents([
        { title: 'A', startDate: new Date(), endDate: new Date() },
        { title: 'B', startDate: 'nope', endDate: new Date() },
      ])
    ).rejects.toThrow('Invalid startDate');
    expect(mockAddEvents).not.toHaveBeenCalled();
  });
});
