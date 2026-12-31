import { Injectable, signal } from '@angular/core';

/**
 * On-device entry point for voice commands: the browser's Web Speech API
 * (`SpeechRecognition` / `webkitSpeechRecognition`). No audio leaves the
 * app through our code — but note the recognition itself is performed by
 * the browser engine, which on some platforms (Chrome) sends audio to the
 * vendor's speech service. That is a platform property, documented in
 * `docs/ai-roadmap.md`; the button only starts on an explicit tap.
 *
 * Unsupported runtimes (Firefox, some Electron builds, insecure origins)
 * report `unsupported` instead of failing silently.
 */

export type VoiceCommandState = 'idle' | 'listening' | 'unsupported' | 'error';

interface SpeechRecognitionAlternativeLike {
    readonly transcript: string;
}

interface SpeechRecognitionEventLike {
    readonly results: ArrayLike<ArrayLike<SpeechRecognitionAlternativeLike>>;
}

interface SpeechRecognitionLike {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: ((event: SpeechRecognitionEventLike) => void) | null;
    onerror: ((event: { readonly error?: string }) => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
    abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

/** App language → BCP-47 tag the speech engine understands. */
const SPEECH_LANGUAGES: Readonly<Record<string, string>> = {
    ar: 'ar-SA',
    ary: 'ar-MA',
    by: 'be-BY',
    de: 'de-DE',
    el: 'el-GR',
    en: 'en-US',
    es: 'es-ES',
    fr: 'fr-FR',
    hu: 'hu-HU',
    it: 'it-IT',
    ja: 'ja-JP',
    ko: 'ko-KR',
    nl: 'nl-NL',
    pl: 'pl-PL',
    'pt-BR': 'pt-BR',
    'pt-PT': 'pt-PT',
    ru: 'ru-RU',
    tr: 'tr-TR',
    uk: 'uk-UA',
    zh: 'zh-CN',
    zhtw: 'zh-TW',
};

export function speechLanguageFor(
    appLanguage: string | null | undefined
): string {
    if (!appLanguage) {
        return 'en-US';
    }
    return (
        SPEECH_LANGUAGES[appLanguage] ??
        SPEECH_LANGUAGES[appLanguage.toLowerCase()] ??
        'en-US'
    );
}

function recognitionConstructor(): SpeechRecognitionConstructor | null {
    if (typeof globalThis === 'undefined') {
        return null;
    }
    const scope = globalThis as Record<string, unknown>;
    const ctor = scope['SpeechRecognition'] ?? scope['webkitSpeechRecognition'];
    return typeof ctor === 'function'
        ? (ctor as SpeechRecognitionConstructor)
        : null;
}

@Injectable({ providedIn: 'root' })
export class VoiceCommandService {
    readonly state = signal<VoiceCommandState>(
        recognitionConstructor() ? 'idle' : 'unsupported'
    );
    /** Last recognition error code (`not-allowed`, `no-speech`, …). */
    readonly lastError = signal<string | null>(null);

    private recognition: SpeechRecognitionLike | null = null;
    private settle: ((transcript: string | null) => void) | null = null;

    get isSupported(): boolean {
        return recognitionConstructor() !== null;
    }

    get isListening(): boolean {
        return this.state() === 'listening';
    }

    /**
     * Listen for one utterance. Resolves with the transcript, or `null`
     * when unsupported, denied, silent, or stopped. Never rejects.
     */
    listen(appLanguage: string | null | undefined): Promise<string | null> {
        const ctor = recognitionConstructor();
        if (!ctor) {
            this.state.set('unsupported');
            return Promise.resolve(null);
        }
        if (this.recognition) {
            this.stop();
            return Promise.resolve(null);
        }

        return new Promise<string | null>((resolve) => {
            const recognition = new ctor();
            this.recognition = recognition;
            this.settle = resolve;
            this.lastError.set(null);
            recognition.lang = speechLanguageFor(appLanguage);
            recognition.continuous = false;
            recognition.interimResults = false;
            recognition.maxAlternatives = 1;
            recognition.onresult = (event) => {
                const transcript =
                    event.results[0]?.[0]?.transcript?.trim() ?? '';
                this.finish(transcript || null);
            };
            recognition.onerror = (event) => {
                this.lastError.set(event.error ?? 'unknown');
                this.state.set('error');
                this.finish(null, true);
            };
            recognition.onend = () => this.finish(null);
            try {
                recognition.start();
                this.state.set('listening');
            } catch {
                this.lastError.set('start-failed');
                this.state.set('error');
                this.finish(null, true);
            }
        });
    }

    stop(): void {
        try {
            this.recognition?.stop();
        } catch {
            // Already stopped; `finish` below still settles the promise.
        }
        this.finish(null);
    }

    private finish(transcript: string | null, keepError = false): void {
        const settle = this.settle;
        if (!settle && !this.recognition) {
            return;
        }
        this.settle = null;
        this.recognition = null;
        if (!keepError && this.state() === 'listening') {
            this.state.set('idle');
        }
        settle?.(transcript);
    }
}
