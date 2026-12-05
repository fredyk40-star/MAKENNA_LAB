import type { GameSessionItem } from "@/lib/student/dto";

export type ResponseValue = string | string[];
export type AnswerMap = Record<string, ResponseValue>;

export type GameItemChange = (itemId: string, value: ResponseValue) => void;

export type GameViewProps = {
  items: GameSessionItem[];
  answers: AnswerMap;
  onChange: GameItemChange;
  disabled?: boolean;
};
