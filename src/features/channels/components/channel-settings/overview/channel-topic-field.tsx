import type { Dispatch, SetStateAction } from 'react';
import { Bold, Italic, Underline, Strikethrough, Eye, Smile } from 'lucide-react';
import {
  SettingsField,
  SettingsTextarea,
} from '@/shared/ui/settings-ui';

interface ChannelTopicFieldProps {
  topic: string;
  setTopic: Dispatch<SetStateAction<string>>;
  insertMarkdown: (prefix: string, suffix?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChannelTopicField({
  topic,
  setTopic,
  insertMarkdown,
  t,
}: ChannelTopicFieldProps) {
  return (
    <SettingsField label={t('Channel Topic')}>
      <div className="border border-border rounded-lg bg-transparent overflow-hidden focus-within:border-primary transition-colors">
        <div className="flex items-center justify-between p-1.5 border-b border-border/60 bg-transparent text-muted-foreground text-xs">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => insertMarkdown('**')}
              className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
              title={t('Bold')}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertMarkdown('*')}
              className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
              title={t('Italic')}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertMarkdown('__')}
              className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
              title={t('Underline')}
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertMarkdown('~~')}
              className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
              title={t('Strikethrough')}
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-3.5 bg-border mx-1" />
            <button
              type="button"
              onClick={() => insertMarkdown('||')}
              className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
              title={t('Spoiler')}
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => insertMarkdown('✨')}
            className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer text-muted-foreground"
            title={t('Emoji / Sticker')}
          >
            <Smile className="w-3.5 h-3.5" />
          </button>
        </div>

        <SettingsTextarea
          id="channel-topic-textarea"
          rows={4}
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={t('Let everyone know how to use this channel!')}
          className="border-0 rounded-none leading-relaxed"
          maxLength={1024}
        />
      </div>
      <div className="flex justify-end">
        <span className="text-xss text-muted-foreground font-mono">
          {1024 - topic.length}
        </span>
      </div>
    </SettingsField>
  );
}
