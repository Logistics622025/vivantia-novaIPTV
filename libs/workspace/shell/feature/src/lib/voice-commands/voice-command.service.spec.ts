import { VoiceCommandService } from './voice-command.service';

class FakeRecognition {
    static last: FakeRecognition | null = null;
    lang = '';
    continuous = true;
    interimResults = true;
    maxAlternatives = 0;
    onresult: ((event: unknown) => void) | null = null;
    onerror: ((event: { error?: string }) => void) | null = null;
    onend: (() => void) | null = null;
    started = false;

    constructor() {
        FakeRecognition.last = this;
    }
    start(): void {
        this.started = true;
    }
    stop(): void {
        this.onend?.();
    }
    abort(): void {
        this.onend?.();
    }
    emit(transcript: string): void {
        this.onresult?.({
            results: [[{ transcript }]],
        });
        this.onend?.();
    }
}

describe('VoiceCommandService', () => {
    const scope = globalThis as Record<string, unknown>;

    afterEach(() => {
        delete scope['SpeechRecognition'];
        delete scope['webkitSpeechRecognition'];
        FakeRecognition.last = null;
    });

    it('reports unsupported when the Web Speech API is absent', async () => {
        const service = new VoiceCommandService();
        expect(service.isSupported).toBe(false);
        expect(service.state()).toBe('unsupported');
        await expect(service.listen('en')).resolves.toBeNull();
    });

    it('listens once in the app language and resolves the transcript', async () => {
        scope['webkitSpeechRecognition'] = FakeRecognition;
        const service = new VoiceCommandService();
        const pending = service.listen('ar');
        const recognition = FakeRecognition.last;
        expect(recognition?.started).toBe(true);
        expect(recognition?.lang).toBe('ar-SA');
        expect(recognition?.continuous).toBe(false);
        expect(service.state()).toBe('listening');
        recognition?.emit('افتح المفضلة');
        await expect(pending).resolves.toBe('افتح المفضلة');
        expect(service.state()).toBe('idle');
    });

    it('surfaces a denied microphone as an error state, not a rejection', async () => {
        scope['SpeechRecognition'] = FakeRecognition;
        const service = new VoiceCommandService();
        const pending = service.listen('en');
        FakeRecognition.last?.onerror?.({ error: 'not-allowed' });
        FakeRecognition.last?.onend?.();
        await expect(pending).resolves.toBeNull();
        expect(service.state()).toBe('error');
        expect(service.lastError()).toBe('not-allowed');
    });
});
