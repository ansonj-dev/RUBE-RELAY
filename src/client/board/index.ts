/** Board entry point (export name is part of the frozen contract). */
import { Board } from './board.ts';
import type { CreateBoard } from './contract.ts';

export const createBoard: CreateBoard = (parent) => new Board(parent);
