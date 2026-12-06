import { render } from '@testing-library/react';
import { LoadingOverlay } from './LoadingOverlay';

describe('LoadingOverlay', () => {
    it('renders nothing when not loading', () => {
        const { container } = render(<LoadingOverlay isLoading={false} />);

        expect(container.firstChild).toBeNull();
    });

    it('renders overlay and three loading dots when loading', () => {
        const { container } = render(<LoadingOverlay isLoading={true} />);

        const overlay = container.querySelector('div.fixed.inset-0');
        expect(overlay).toBeInTheDocument();

        const dots = container.querySelectorAll('span.animate-bounce');
        expect(dots).toHaveLength(3);
    });
});