export type DiscoveryWorldTopicId =
  | "animals-plants"
  | "weather-watch"
  | "healthy-habits"
  | "transport-community";

export type DiscoveryWorldTopic = {
  id: DiscoveryWorldTopicId;
  title: string;
  icon: string;
  description: string;
  facts: Array<{ icon: string; title: string; text: string }>;
  question: {
    prompt: string;
    choices: string[];
    answer: string;
    explanation: string;
  };
};

export const DISCOVERY_WORLD_TOPICS: DiscoveryWorldTopic[] = [
  {
    id: "animals-plants",
    title: "Animals & Plants",
    icon: "🌱",
    description: "Discover living things in Ghana and what they need.",
    facts: [
      { icon: "🌿", title: "Plants grow", text: "Plants need sunlight, water and air to grow." },
      { icon: "🥭", title: "Ghanaian plants", text: "Mango trees and maize plants are examples of plants that grow in Ghana." },
      { icon: "🐐", title: "Animals have needs", text: "Animals need food, water, air and a safe place to live." },
    ],
    question: {
      prompt: "Which one is a plant?",
      choices: ["A goat", "A mango tree", "A stone"],
      answer: "A mango tree",
      explanation: "A mango tree is a living plant. It grows and can make fruit.",
    },
  },
  {
    id: "weather-watch",
    title: "Weather Watch",
    icon: "🌦️",
    description: "Look at the sky and learn about Ghana's weather.",
    facts: [
      { icon: "☀️", title: "Sunshine", text: "The Sun gives Earth light and warmth." },
      { icon: "🌧️", title: "Rain", text: "Rain gives water to gardens, farms, rivers and people." },
      { icon: "🇬🇭", title: "Seasons in Ghana", text: "Ghana has rainy and dry seasons. Their timing can differ from place to place." },
    ],
    question: {
      prompt: "What is a helpful thing to carry when it is raining?",
      choices: ["An umbrella", "A paper fan", "A sunhat only"],
      answer: "An umbrella",
      explanation: "An umbrella can help keep rain off you. Ask an adult before going outside.",
    },
  },
  {
    id: "healthy-habits",
    title: "Healthy Habits & Safety",
    icon: "🧼",
    description: "Learn simple ways to care for yourself and stay safe.",
    facts: [
      { icon: "🫧", title: "Clean hands", text: "Wash your hands with soap and clean water before eating and after using the toilet." },
      { icon: "💧", title: "Safe water", text: "Drink water that a trusted adult says is clean and safe." },
      { icon: "🚸", title: "Road safety", text: "Stay with a trusted adult near roads and hold their hand when crossing." },
    ],
    question: {
      prompt: "What should you use to wash your hands?",
      choices: ["Soap and clean water", "Dry sand", "A leaf"],
      answer: "Soap and clean water",
      explanation: "Soap and clean water help wash dirt and germs from your hands.",
    },
  },
  {
    id: "transport-community",
    title: "Transport & Community",
    icon: "🚐",
    description: "Meet the helpers and transport you may see around you.",
    facts: [
      { icon: "🚐", title: "Trotros", text: "A trotro is a shared minibus used by many people to travel in Ghana." },
      { icon: "👩🏽‍🌾", title: "Community helpers", text: "Farmers, teachers, nurses and market traders all help their communities." },
      { icon: "🚦", title: "Crossing safely", text: "Use a safe crossing with a trusted adult. Stop, look and listen before crossing." },
    ],
    question: {
      prompt: "Who should help you cross a busy road?",
      choices: ["A trusted adult", "A stranger you just met", "No one"],
      answer: "A trusted adult",
      explanation: "A trusted adult can help you choose a safe place and cross carefully.",
    },
  },
];
