import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Home from './Home';

describe('Home', () => {
  it('renders ohtodev heading and explorer links', () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );
    expect(screen.getByRole('heading', { level: 1, name: /ohtodev/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /bash concepts/i })).toHaveAttribute('href', '/bash');
    expect(screen.getByRole('link', { name: /regex explorer/i })).toHaveAttribute('href', '/regex');
  });

  it('external GitHub links have rel="noopener noreferrer"', () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>
    );
    const starLink = screen.getByRole('link', { name: /star on github/i });
    const issuesLink = screen.getByRole('link', { name: /issues/i });
    expect(starLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(starLink).toHaveAttribute('target', '_blank');
    expect(issuesLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(issuesLink).toHaveAttribute('target', '_blank');
  });
});
