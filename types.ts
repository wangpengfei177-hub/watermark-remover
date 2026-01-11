export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  points: Point[];
  size: number;
}

export enum AppState {
  IDLE = 'IDLE',
  READY = 'READY', // Image loaded
  PROCESSING = 'PROCESSING',
  DONE = 'DONE',
  ERROR = 'ERROR'
}

export interface DrawingSize {
  width: number;
  height: number;
}