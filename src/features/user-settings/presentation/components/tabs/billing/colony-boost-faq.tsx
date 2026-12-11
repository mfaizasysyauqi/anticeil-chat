import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

export function ColonyBoostFaq() {
  const { t } = useTranslation();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  return (
    <div className="space-y-4 pt-4">
      <h3 className="text-xl font-bold text-foreground">
        {t('Boosting FAQ')}
      </h3>

      <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        {[
          {
            q: 'What is a Colony Boost?',
            a: 'Colony Boosting is a way to support your favorite community and unlock premium perks for all members, such as better audio, 1080p/4K streams, custom vanity URLs, and hundreds of extra emoji slots.',
          },
          {
            q: 'How do I Boost a colony?',
            a: "Click 'Boost this colony' next to any colony in your list above, or click the colony dropdown menu in the sidebar and choose Colony Boost.",
          },
          {
            q: 'Can I Boost a Colony multiple times?',
            a: 'Yes! You can apply multiple Boosts to the same colony to help it reach higher perk levels faster.',
          },
          {
            q: 'Can I continue Boosting a colony after it reaches Level 3?',
            a: 'Yes, you can continue boosting a Level 3 colony to provide a buffer against expired boosts and ensure the colony never loses its Level 3 status.',
          },
          {
            q: "What are 'additional perks' and how are they different from Levels?",
            a: 'Additional perks allow colonies to unlock specialized benefits such as extra soundboard slots or custom themes even before hitting the next full milestone level.',
          },
          {
            q: 'How much do the new additional perks cost?',
            a: 'Additional perks are unlocked using available Boost slots or through community contributor points.',
          },
          {
            q: 'Are additional perks replacing the current colony level system?',
            a: 'No, the 3-tier Level system remains the core progression milestone for all colonies.',
          },
          {
            q: 'Do additional perks use separate Boosts from my colony level?',
            a: "No, all Boosts contribute towards your colony's total level pool.",
          },
          {
            q: 'Are additional perks a one-time purchase, or do they require ongoing Boosts?',
            a: 'Perks remain active as long as the colony maintains the required number of active subscriber boosts.',
          },
        ].map((faq, i) => {
          const isOpen = openFaqIndex === i;
          return (
            <div key={i}>
              <button
                type="button"
                onClick={() => setOpenFaqIndex(isOpen ? null : i)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors cursor-pointer"
              >
                <span className="text-xs font-bold text-foreground">
                  {t(faq.q)}
                </span>
                <ChevronDown
                  className={cn(
                    'w-4 h-4 text-muted-foreground transition-transform duration-200 shrink-0 ml-2',
                    isOpen && 'rotate-180',
                  )}
                />
              </button>
              {isOpen && (
                <div className="px-4 pb-4 pt-1 text-xs text-muted-foreground leading-relaxed bg-muted/10 border-t border-border/40">
                  {t(faq.a)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
