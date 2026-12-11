import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import HomePage from '@/app/page';
import { ThemeProvider } from '@/context/ThemeContext';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

describe('ArcTune scaffold smoke test', () => {
  it('renders the ArcTune heading inside ThemeProvider', () => {
    render(
      <ThemeProvider>
        <HomePage />
      </ThemeProvider>,
    );
    expect(screen.getByRole('heading', { name: 'ArcTune' })).toBeInTheDocument();
  });
});
