import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import HomePage from '@/app/page';

describe('ArcTune scaffold smoke test', () => {
  it('renders the ArcTune heading', () => {
    render(<HomePage />);
    expect(screen.getByRole('heading', { name: 'ArcTune' })).toBeInTheDocument();
  });
});
