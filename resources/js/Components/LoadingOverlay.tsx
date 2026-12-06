export function LoadingOverlay({ isLoading }: { isLoading: boolean }) {
    return (
        <>
            {isLoading && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/20 backdrop-blur-sm duration-300 animate-in fade-in">
                    <div className="flex items-center gap-2 text-slate-100">
                        <span className="h-2 w-2 animate-bounce rounded-full bg-slate-600 [animation-delay:-0.3s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-slate-600 [animation-delay:-0.15s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-slate-600" />
                    </div>
                </div>
            )}
        </>
    );
}
