import { describe, it, expect } from 'vitest';
import { menuItems } from '../src/ui/menu.js';

describe('main menu items', () => {
  it('starts with New Game when there is no save', () => {
    const items = menuItems(null);
    expect(items[0].go).toBe('newgame');
    expect(items.some((i) => i.go === 'continue')).toBe(false);
  });

  it('puts Continue first when a save exists, naming where it resumes', () => {
    const items = menuItems({ chapter: 'Act I', levelName: 'Two Roads' });
    expect(items[0].go).toBe('continue');
    expect(items[0].hint).toContain('Two Roads');
    expect(items[1].go).toBe('newgame');
  });

  it('always offers the other modes in a fixed order', () => {
    const order = menuItems(null).map((i) => i.go);
    expect(order).toEqual(['newgame', 'endless', 'custom', 'codex', 'leaderboard', 'settings']);
  });
});
