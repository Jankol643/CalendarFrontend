import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  forwardRef,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Component({
  selector: 'app-line-numbered-textarea',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './line-numbered-textarea.component.html',
  styleUrl: './line-numbered-textarea.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => LineNumberedTextareaComponent),
      multi: true,
    },
  ],
})
export class LineNumberedTextareaComponent implements ControlValueAccessor {
  private static nextId = 0;
  private readonly uid = ++LineNumberedTextareaComponent.nextId;
  readonly inputId = `line-numbered-textarea-${this.uid}`;
  readonly errorId = `line-numbered-textarea-error-${this.uid}`;

  // Works with both [(value)] and Reactive Forms (formControl / formControlName)
  value = model<string>('');

  // Accessibility & validation inputs (EN 301 549)
  label = input<string>('');
  ariaLabel = input<string>('Code or text editor with line numbers');
  placeholder = input<string>('');
  invalid = input<boolean>(false);
  errorMessage = input<string>('');

  protected isDisabled = signal(false);

  private textarea = viewChild.required<ElementRef<HTMLTextAreaElement>>('textarea');
  private gutter = viewChild.required<ElementRef<HTMLDivElement>>('gutter');
  private mirror = viewChild.required<ElementRef<HTMLDivElement>>('mirror');
  private destroyRef = inject(DestroyRef);

  rawLines = computed(() => this.value().split('\n'));
  gutterRows = signal<(number | '')[]>([1]);

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    effect(() => {
      this.rawLines();
      queueMicrotask(() => this.recalculateLineNumbers());
    });

    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.recalculateLineNumbers());
      observer.observe(this.textarea().nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  // ControlValueAccessor implementation
  writeValue(val: string | null): void {
    this.value.set(val ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  // DOM event handlers
  onInput(event: Event): void {
    const newValue = (event.target as HTMLTextAreaElement).value;
    this.value.set(newValue);
    this.onChange(newValue);
  }

  onBlur(): void {
    this.onTouched();
  }

  syncScroll(): void {
    this.gutter().nativeElement.scrollTop = this.textarea().nativeElement.scrollTop;
  }

  private recalculateLineNumbers(): void {
    const mirrorEl = this.mirror().nativeElement;
    const textareaEl = this.textarea().nativeElement;

      // Skip calculation while hidden inside an inactive mat-tab
  if (!textareaEl.clientWidth) return;

    mirrorEl.style.width = `${textareaEl.clientWidth}px`;

    const lineHeight = parseFloat(getComputedStyle(textareaEl).lineHeight) || 24;
    const rows: (number | '')[] = [];
    const children = mirrorEl.children;

    for (let i = 0; i < children.length; i++) {
      const height = (children[i] as HTMLElement).getBoundingClientRect().height;
      const wrappedCount = Math.max(1, Math.round(height / lineHeight));

      rows.push(i + 1);
      for (let w = 1; w < wrappedCount; w++) {
        rows.push('');
      }
    }

    this.gutterRows.set(rows);
    this.syncScroll();
  }
}
