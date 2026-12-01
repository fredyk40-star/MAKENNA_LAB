export type StoryPageData = {
  pageNumber: number;
  image: string;
  text: string;
  audio?: string;
};

export type StoryQuizQuestion = {
  question: string;
  options: string[];
  answer: string;
};

export type StoryData = {
  id: string;
  title: string;
  level: string;
  pages: StoryPageData[];
  questions: StoryQuizQuestion[];
};
