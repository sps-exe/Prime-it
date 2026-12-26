
import { Sparkles } from 'lucide-react';

export function PremiumBadge() {
    return (
        <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-sm font-bold bg-sun border-2 border-ink">
            <Sparkles className="w-2.5 h-2.5" />
            <span>PRO</span>
        </div>
    );
}
