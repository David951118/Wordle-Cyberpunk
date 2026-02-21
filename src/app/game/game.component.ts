import { Component, OnInit, OnDestroy, HostListener, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { WordleService, GameState, Cell } from '../services/wordle.service';

@Component({
  selector: 'app-game',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.scss'],
})
export class GameComponent implements OnInit, OnDestroy {
  state!: GameState;
  showMessage = false;
  messageTimeout: any;
  flipRow = -1;
  bounceRow = -1;

  readonly KEYBOARD_ROWS = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ'],
    ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '⌫'],
  ];

  constructor(
    public wordleService: WordleService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe((params) => {
      const gameNumber = params['id'] ? parseInt(params['id'], 10) : 1;
      this.initGame(gameNumber);
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.messageTimeout);
  }

  initGame(gameNumber: number): void {
    const secretWord = this.wordleService.getWordByIndex(gameNumber);
    this.state = {
      board: this.wordleService.createInitialBoard(),
      currentRow: 0,
      currentCol: 0,
      gameOver: false,
      won: false,
      secretWord,
      gameNumber,
      keyboardMap: {},
      message: '',
    };
    this.flipRow = -1;
    this.bounceRow = -1;
  }

  isSubmitting = false;

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (this.state.gameOver || this.isSubmitting) return;
    const key = event.key.toUpperCase();
    if (key === 'ENTER') {
      this.submitGuess();
    } else if (key === 'BACKSPACE') {
      this.state = this.wordleService.deleteLetter(this.state);
    } else if (/^[A-ZÑ]$/.test(key)) {
      this.state = this.wordleService.addLetter(this.state, key);
    }
  }

  onKey(key: string): void {
    if (this.state.gameOver || this.isSubmitting) return;
    if (key === 'ENTER') {
      this.submitGuess();
    } else if (key === '⌫') {
      this.state = this.wordleService.deleteLetter(this.state);
    } else {
      this.state = this.wordleService.addLetter(this.state, key);
    }
  }

  async submitGuess(): Promise<void> {
    const prevRow = this.state.currentRow;
    const guess = this.state.board[prevRow].map((c) => c.letter).join('');

    // Si la palabra no está completa
    if (guess.length < this.wordleService.COLS) {
      this.showToast('La palabra debe tener 5 letras.');
      this.bounceRow = prevRow;
      setTimeout(() => {
        this.bounceRow = -1;
      }, 600);
      return;
    }

    this.isSubmitting = true; // Bloquea entradas nuevas

    try {
      const prev = this.state;
      // Ahora es asíncrono y hace ping a internet
      const next = await this.wordleService.submitGuess(this.state);

      if (next.message && next.currentRow === prev.currentRow && !next.gameOver) {
        this.showToast(next.message);
        this.bounceRow = prevRow;
        setTimeout(() => {
          this.bounceRow = -1;
          this.cdr.detectChanges();
        }, 600);
        this.state = next;
        this.cdr.detectChanges();
        return;
      }

      this.flipRow = prevRow;
      this.state = next;
      this.cdr.detectChanges();

      if (next.message) {
        setTimeout(() => {
          if (next.won) this.bounceRow = prevRow;
          this.showToast(next.message);
          this.cdr.detectChanges();
        }, 1800);
      }
    } finally {
      this.isSubmitting = false; // Desbloquea
      this.cdr.detectChanges();
    }
  }

  showToast(msg: string): void {
    this.state = { ...this.state, message: msg };
    this.showMessage = true;
    clearTimeout(this.messageTimeout);
    this.messageTimeout = setTimeout(() => {
      this.showMessage = false;
      this.cdr.detectChanges();
    }, 3000);
  }

  newGame(): void {
    const nextId = this.state.gameNumber + 1;
    this.router.navigate(['/game', nextId]);
  }

  getCellClass(cell: Cell, rowIdx: number, colIdx: number): string {
    const classes: string[] = ['wordle-cell'];
    if (rowIdx === this.flipRow) classes.push(`flip-col-${colIdx}`);
    if (rowIdx === this.bounceRow && this.state.won) classes.push(`bounce-col-${colIdx}`);
    if (rowIdx === this.bounceRow && !this.state.won) classes.push('shake');
    if (cell.state !== 'empty' && cell.state !== 'tbd' && rowIdx === this.flipRow) {
      classes.push(`state-${cell.state}`);
    } else if (cell.state !== 'empty' && rowIdx !== this.flipRow) {
      classes.push(`state-${cell.state}`);
    }
    if (cell.letter && cell.state === 'tbd') classes.push('tbd');
    if (!cell.letter) classes.push('empty');
    return classes.join(' ');
  }

  getKeyClass(key: string): string {
    const state = this.state.keyboardMap[key];
    const base = 'kb-key';
    if (key === 'ENTER') return `${base} kb-enter`;
    if (key === '⌫') return `${base} kb-back`;
    if (!state) return base;
    return `${base} kb-${state}`;
  }

  trackRow(index: number): number {
    return index;
  }
  trackCol(index: number): number {
    return index;
  }
  trackKey(index: number, key: string): string {
    return key;
  }
}
