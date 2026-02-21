import { Injectable } from '@angular/core';
import { WORD_LIST } from './words.data';

export type LetterState = 'correct' | 'present' | 'absent' | 'empty' | 'tbd';

export interface Cell {
  letter: string;
  state: LetterState;
}

export interface GameState {
  board: Cell[][];
  currentRow: number;
  currentCol: number;
  gameOver: boolean;
  won: boolean;
  secretWord: string;
  gameNumber: number;
  keyboardMap: Record<string, LetterState>;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class WordleService {
  readonly ROWS = 6;
  readonly COLS = 5;
  private wordList = WORD_LIST.filter((w) => w.length === 5);

  createInitialBoard(): Cell[][] {
    return Array.from({ length: this.ROWS }, () =>
      Array.from({ length: this.COLS }, () => ({ letter: '', state: 'empty' as LetterState })),
    );
  }

  getWordByIndex(index: number): string {
    const validIndex =
      (((index - 1) % this.wordList.length) + this.wordList.length) % this.wordList.length;
    return this.wordList[validIndex];
  }

  getRandomWord(): string {
    return this.wordList[Math.floor(Math.random() * this.wordList.length)];
  }

  getTotalWords(): number {
    return this.wordList.length;
  }

  isValidWord(word: string): boolean {
    return this.wordList.includes(word.toUpperCase());
  }

  evaluateGuess(guess: string, secret: string): LetterState[] {
    const result: LetterState[] = Array(this.COLS).fill('absent');
    const secretArr = secret.split('');
    const guessArr = guess.split('');
    const secretCount: Record<string, number> = {};

    for (let i = 0; i < this.COLS; i++) {
      if (guessArr[i] === secretArr[i]) {
        result[i] = 'correct';
        secretCount[secretArr[i]] = (secretCount[secretArr[i]] ?? 0) - 1;
      } else {
        secretCount[secretArr[i]] = (secretCount[secretArr[i]] ?? 0) + 1;
      }
    }

    for (let i = 0; i < this.COLS; i++) {
      if (result[i] === 'correct') continue;
      const letter = guessArr[i];
      if ((secretCount[letter] ?? 0) > 0) {
        result[i] = 'present';
        secretCount[letter]--;
      }
    }

    return result;
  }

  async verifyWordExistence(word: string): Promise<boolean> {
    try {
      // Usaremos un diccionario abierto oficial tipo wiktionary o wordnik para la raiz
      // En este caso, hacemos una llamada combinada rápida a la Wikipedia en español (Wiktionary ES)
      const formattedWord = word.toLowerCase();
      // Buscamos si existe la página en Wikcionario Español con timeout de 2.5s para no hacer muy lento el juego
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);

      const response = await fetch(
        `https://es.wiktionary.org/w/api.php?action=query&titles=${formattedWord}&format=json&origin=*`,
        {
          signal: controller.signal,
          // La API de Wikimedia exige un Client User-Agent para no bloquearnos y responder en verdadero JSON
          headers: {
            Accept: 'application/json',
            'User-Agent': 'WordleApp/1.0 (Angular Educational Wordle)',
          },
        },
      );
      clearTimeout(timeoutId);

      if (!response.ok) return true; // Cae la api, permitimos avanzar.

      const data = await response.json();
      const pages = data.query.pages;

      // La API de Wikipedia (Wiktionary) en 'pages' retorna un objeto con llaves según el ID de página.
      // Si la key es "-1" significa que la página de esa palabra NO existe (es decir, palabra no inventariada o falsa).
      if (pages['-1']) {
        return false;
      }

      // La página (palabra) existe, por lo cual es una palabra válida
      return true;
    } catch (e) {
      // Fallback de seguridad, dejamos que se valide ciegamente
      return true;
    }
  }

  // Ahora Submit es Asíncrono
  async submitGuess(state: GameState): Promise<GameState> {
    const guess = state.board[state.currentRow].map((c) => c.letter).join('');

    if (guess.length < this.COLS) {
      return { ...state, message: 'La palabra debe tener 5 letras.' };
    }

    // <-- FUNCIONALIDAD AVANZADA: Validar mediante external API si existe en español -->
    const existsInSpanish = await this.verifyWordExistence(guess);

    if (!existsInSpanish) {
      // En caso de que el Diccionario reporte 404 NOT FOUND para esa palabra
      return { ...state, message: 'La palabra no existe en el diccionario.' };
    }

    // ... Continúa el flujo base del wordle original
    const evaluation = this.evaluateGuess(guess, state.secretWord);
    const newBoard = state.board.map((row, ri) =>
      ri === state.currentRow
        ? row.map((cell, ci) => ({ ...cell, state: evaluation[ci] }))
        : row.map((cell) => ({ ...cell })),
    );

    const newKeyboard = { ...state.keyboardMap };
    for (let i = 0; i < this.COLS; i++) {
      const letter = guess[i];
      const prev = newKeyboard[letter];
      const curr = evaluation[i];
      if (!prev || this.statePriority(curr) > this.statePriority(prev)) {
        newKeyboard[letter] = curr;
      }
    }

    const won = evaluation.every((s) => s === 'correct');
    const nextRow = state.currentRow + 1;
    const gameOver = won || nextRow >= this.ROWS;
    let message = '';
    if (won) message = '¡Ganaste! La palabra era ' + state.secretWord;
    else if (gameOver) message = 'Game Over. La palabra era: ' + state.secretWord;

    return {
      ...state,
      board: newBoard,
      currentRow: gameOver ? state.currentRow : nextRow,
      currentCol: 0,
      gameOver,
      won,
      keyboardMap: newKeyboard,
      message,
    };
  }

  addLetter(state: GameState, letter: string): GameState {
    if (state.gameOver || state.currentCol >= this.COLS) return state;
    const newBoard = state.board.map((row) => row.map((cell) => ({ ...cell })));
    newBoard[state.currentRow][state.currentCol] = { letter: letter.toUpperCase(), state: 'tbd' };
    return { ...state, board: newBoard, currentCol: state.currentCol + 1, message: '' };
  }

  deleteLetter(state: GameState): GameState {
    if (state.gameOver || state.currentCol <= 0) return state;
    const newBoard = state.board.map((row) => row.map((cell) => ({ ...cell })));
    newBoard[state.currentRow][state.currentCol - 1] = { letter: '', state: 'empty' };
    return { ...state, board: newBoard, currentCol: state.currentCol - 1, message: '' };
  }

  private statePriority(s: LetterState): number {
    const p: Record<LetterState, number> = { correct: 3, present: 2, absent: 1, empty: 0, tbd: 0 };
    return p[s];
  }
}
