import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-how-to-play',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './how-to-play.component.html',
  styleUrls: ['./how-to-play.component.scss'],
})
export class HowToPlayComponent {
  examples = [
    {
      word: 'GATOS',
      states: ['correct', 'absent', 'absent', 'absent', 'absent'],
      explanation: 'La letra <strong>G</strong> está en la palabra y en la posición correcta.',
    },
    {
      word: 'VOCAL',
      states: ['absent', 'absent', 'present', 'absent', 'absent'],
      explanation: 'La letra <strong>C</strong> está en la palabra pero en posición incorrecta.',
    },
    {
      word: 'CANTO',
      states: ['absent', 'absent', 'absent', 'absent', 'absent'],
      explanation: 'La letra <strong>O</strong> no está en la palabra.',
    },
  ];
}
