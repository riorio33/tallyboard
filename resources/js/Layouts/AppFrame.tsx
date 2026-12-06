import { appName } from '@/lib/brand';
import { Link } from '@inertiajs/react';
import { PropsWithChildren } from 'react';
import { Toaster } from 'sonner';

const Logo = () => (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
        <rect width="32" height="32" rx="8" className="fill-teal-700" />
        <path
            d="M7 22.5 13 15l4.5 4L25 9.5"
            fill="none"
            stroke="#fff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <path
            d="M7 25.5h18"
            className="stroke-teal-200"
            strokeWidth="2"
            strokeLinecap="round"
        />
    </svg>
);

export default function AppFrame({ children }: PropsWithChildren) {
    return (
        <div className="min-h-screen w-full">
            <Toaster richColors />
            <nav className="flex h-16 w-full items-center gap-4 border-b bg-card px-10">
                <Link
                    href={route('tallyboard.index')}
                    className="flex items-center gap-3"
                >
                    <Logo />
                    <h1 className="text-xl font-bold tracking-tight">
                        {appName}
                    </h1>
                </Link>
                <span className="hidden text-sm text-muted-foreground sm:inline">
                    Budget vs spend tracking
                </span>
                <span className="ml-auto rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                    Demo &middot; all data is fictional
                </span>
            </nav>
            <main className="px-6">{children}</main>
        </div>
    );
}
