import { Snake } from './Snake.js';
import { CircuitBounce } from './CircuitBounce.js';
import { NeuralInvaders } from './NeuralInvaders.js';

function createLauncher(Game) {
  return (canvas, game = new Game(canvas)) => {
    game.start();
    return game;
  };
}

export const GAME_REGISTRY = [
  {
    id: 'snake',
    name: 'Snake',
    description: {
      en: 'Eat, grow and avoid hitting the walls or your tail.',
      vi: 'Ăn mồi, lớn dần và tránh đâm vào tường hoặc đuôi.',
    },
    genre: 'action',
    status: 'playable',
    launch: createLauncher(Snake),
  },
  {
    id: 'circuit-bounce',
    name: 'Circuit Bounce',
    description: {
      en: 'Break bricks and clear each circuit.',
      vi: 'Phá gạch và chinh phục các màn chơi.',
    },
    genre: 'brick-breaker',
    status: 'playable',
    launch: createLauncher(CircuitBounce),
  },
  {
    id: 'neural-invaders',
    name: 'Neural Invaders',
    description: {
      en: 'Dodge enemy fire and take down the invading fleet.',
      vi: 'Né đạn và đánh bại hạm đội xâm lược.',
    },
    genre: 'shoot-em-up',
    status: 'playable',
    launch: createLauncher(NeuralInvaders),
  },
];
