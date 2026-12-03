// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { NAV } from '@/constants/navigation';
import { DashboardProvider } from '@/context/DashboardContext';

beforeAll(() => {
  class RO { observe() {} unobserve() {} disconnect() {} }
  vi.stubGlobal('ResizeObserver', RO);
  window.scrollTo = () => {};
});
afterEach(() => { cleanup(); localStorage.clear(); });

const mount = (path: string) => render(<MemoryRouter initialEntries={[path]}><DashboardProvider><App /></DashboardProvider></MemoryRouter>);

describe('Sales Command Center routes', () => {
  for (const t of NAV) {
    it(`renders ${t.label} (${t.path}) without errors`, async () => {
      const err = vi.spyOn(console, 'error').mockImplementation(() => {});
      mount(t.path);
      await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t.label), { timeout: 15000 });
      await waitFor(() => expect(document.querySelectorAll('.card, .kpi, .minigrid').length).toBeGreaterThan(0), { timeout: 15000 });
      expect(screen.queryByText(/could not be rendered/i)).toBeNull();
      expect(err).not.toHaveBeenCalled();
      err.mockRestore();
    }, 30000);
  }

  it('filters change the data shown (rep chip updates the subtitle count)', async () => {
    mount('/leads');
    const sub = () => document.querySelector('header [aria-live]')!.textContent!;
    await waitFor(() => expect(sub()).toMatch(/opportunities in view/));
    const before = sub();
    fireEvent.click(await screen.findByRole('button', { name: 'Aravind J' }));
    await waitFor(() => expect(sub()).not.toBe(before));
  });

  it('FY toggle switches fiscal basis', async () => {
    mount('/command');
    fireEvent.click(await screen.findByRole('button', { name: /Bentley \(Jan–Dec\)/ }));
    await waitFor(() => expect(document.querySelector('header [aria-live]')!.textContent).toMatch(/Bentley FY/));
  });
});
