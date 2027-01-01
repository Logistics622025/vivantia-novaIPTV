import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    output,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { parseVoiceCommand, type VoiceCommand } from './voice-command.parser';
import { VoiceCommandService } from './voice-command.service';

/**
 * Mic button inside the shell search field. Presentational: it captures
 * one utterance, parses it, and emits the command; the shell facade owns
 * navigation/search so this stays testable without a router.
 */
@Component({
    selector: 'app-voice-command-button',
    imports: [MatIcon, MatTooltip, TranslatePipe],
    template: `
        <button
            type="button"
            class="voice-button"
            [class.is-listening]="listening()"
            data-test-id="voice-command-button"
            [disabled]="unsupported()"
            [attr.aria-pressed]="listening()"
            [attr.aria-label]="labelKey() | translate"
            [matTooltip]="labelKey() | translate"
            (click)="onToggle($event)"
        >
            <mat-icon>{{ listening() ? 'mic' : 'mic_none' }}</mat-icon>
        </button>
        <span class="voice-status" role="status" aria-live="polite">
            @if (listening()) {
                {{ 'WORKSPACE.SHELL.VOICE.LISTENING' | translate }}
            } @else if (failed()) {
                {{ 'WORKSPACE.SHELL.VOICE.ERROR' | translate }}
            }
        </span>
    `,
    styles: `
        :host {
            display: inline-flex;
            flex-shrink: 0;
        }
        .voice-button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 28px;
            height: 28px;
            padding: 0;
            border: none;
            border-radius: 8px;
            background: transparent;
            color: var(--app-selection-color, #ebbb66);
            cursor: pointer;
            app-region: no-drag;
        }
        .voice-button mat-icon {
            font-size: 18px;
            width: 18px;
            height: 18px;
        }
        .voice-button:hover:not(:disabled),
        .voice-button:focus-visible {
            background: var(--app-selection-surface, rgba(235, 187, 102, 0.16));
        }
        .voice-button:focus-visible {
            outline: 2px solid var(--app-focus-ring, #ffdf92);
            outline-offset: 1px;
        }
        .voice-button.is-listening {
            background: var(--app-selection-color, #ebbb66);
            color: var(--app-selection-on-color, #1a1204);
            animation: voice-pulse 1.2s ease-in-out infinite;
        }
        .voice-button:disabled {
            color: var(--mat-sys-on-surface-variant);
            opacity: 0.45;
            cursor: not-allowed;
        }
        .voice-status {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip-path: inset(50%);
            white-space: nowrap;
        }
        @keyframes voice-pulse {
            50% {
                box-shadow: 0 0 0 5px
                    var(--app-selection-surface, rgba(235, 187, 102, 0.25));
            }
        }
        @media (prefers-reduced-motion: reduce) {
            .voice-button.is-listening {
                animation: none;
            }
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoiceCommandButtonComponent {
    private readonly voice = inject(VoiceCommandService);
    private readonly translate = inject(TranslateService);

    readonly commandRequested = output<VoiceCommand>();

    readonly listening = computed(() => this.voice.state() === 'listening');
    readonly unsupported = computed(() => this.voice.state() === 'unsupported');
    readonly failed = computed(() => this.voice.state() === 'error');
    readonly labelKey = computed(() =>
        this.unsupported()
            ? 'WORKSPACE.SHELL.VOICE.UNSUPPORTED'
            : this.listening()
              ? 'WORKSPACE.SHELL.VOICE.STOP'
              : 'WORKSPACE.SHELL.VOICE.START'
    );

    async onToggle(event: Event): Promise<void> {
        // The button sits inside the search field's <label>; keep the
        // click from focusing the input / submitting anything.
        event.preventDefault();
        event.stopPropagation();
        if (this.listening()) {
            this.voice.stop();
            return;
        }
        const transcript = await this.voice.listen(
            this.translate.currentLang || this.translate.defaultLang
        );
        if (transcript) {
            this.commandRequested.emit(parseVoiceCommand(transcript));
        }
    }
}
