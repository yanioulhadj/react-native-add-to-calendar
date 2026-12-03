import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import NativeAddToCalendar from '../NativeAddToCalendar';
import { presentEventEditor } from '../index';

jest.mock('../NativeAddToCalendar', () => ({
  __esModule: true,
  default: { presentEventEditor: jest.fn() },
}));

const mockPresentEventEditor = jest.mocked(
  NativeAddToCalendar.presentEventEditor
);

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
