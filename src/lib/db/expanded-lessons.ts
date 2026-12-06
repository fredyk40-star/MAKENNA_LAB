import { sql } from "drizzle-orm";

import {
  CORE_CURRICULUM_STRANDS,
  CORE_CURRICULUM_STRAND_SOURCE,
} from "@/lib/db/core-curriculum-strands";
import { SECOND_CHECKS } from "@/lib/db/expanded-lesson-second-checks";

import { db } from "./index";
import {
  lessonCurriculumMap,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessons,
  lessonSections,
} from "./schema";

export type SubjectCode =
  | "mathematics"
  | "science-stem"
  | "language-literacy"
  | "creative-arts"
  | "music-rhythm"
  | "social-studies";

type AgeBand = {
  code: "little_explorers" | "young_discoverers" | "future_innovators";
  shortKey: "le" | "yd" | "fi";
  label: string;
  minAge: number;
  maxAge: number;
  difficulty: 1 | 2 | 3;
  estimatedMinutes: number;
  xpReward: number;
};

const AGE_BANDS: readonly AgeBand[] = [
  {
    code: "little_explorers",
    shortKey: "le",
    label: "Little Explorers (Ages 5–7)",
    minAge: 5,
    maxAge: 7,
    difficulty: 1,
    estimatedMinutes: 10,
    xpReward: 20,
  },
  {
    code: "young_discoverers",
    shortKey: "yd",
    label: "Young Discoverers (Ages 8–11)",
    minAge: 8,
    maxAge: 11,
    difficulty: 2,
    estimatedMinutes: 15,
    xpReward: 25,
  },
  {
    code: "future_innovators",
    shortKey: "fi",
    label: "Future Innovators (Ages 12–15)",
    minAge: 12,
    maxAge: 15,
    difficulty: 3,
    estimatedMinutes: 20,
    xpReward: 35,
  },
] as const;

type TopicSeed = {
  strandIndex: 0 | 1 | 2 | 3;
  topic: string;
  concept: string;
  exampleLittle: string;
  exampleYoung: string;
  exampleFuture: string;
  practiceTask: string;
  exercisePrompt: string;
  expectedAnswer: string;
};

const SUBJECT_SHORT_KEY: Record<SubjectCode, string> = {
  mathematics: "math",
  "science-stem": "sci",
  "language-literacy": "lang",
  "creative-arts": "art",
  "music-rhythm": "mus",
  "social-studies": "soc",
};

// 43 topics per subject × 3 age bands × 4 stages = 516 lessons per subject (3,096 total)
const TOPIC_BANK: Record<SubjectCode, readonly TopicSeed[]> = {
  mathematics: [
    // Strand 0: Numbers and Operations (11)
    { strandIndex: 0, topic: "Counting Forward & Back", concept: "Numbers follow a steady order one step at a time.", exampleLittle: "Count 1 to 20 using bottle caps", exampleYoung: "Count in steps up to 1,000", exampleFuture: "Compare large whole numbers and integers", practiceTask: "Say the next three numbers in the sequence.", exercisePrompt: "What number comes right after 19?", expectedAnswer: "20" },
    { strandIndex: 0, topic: "Place Value Foundations", concept: "Each digit's position tells its value: ones, tens, hundreds, thousands.", exampleLittle: "Group 14 sticks into 1 ten and 4 ones", exampleYoung: "Expand 452 as 400 + 50 + 2", exampleFuture: "Identify decimal and millions place values", practiceTask: "Break a two- or three-digit number into tens and ones.", exercisePrompt: "What is the value of 5 in 52?", expectedAnswer: "50" },
    { strandIndex: 0, topic: "Comparing & Ordering Numbers", concept: "Compare quantities using greater than, less than, and equal to.", exampleLittle: "Compare 7 mangoes and 9 mangoes", exampleYoung: "Order 305, 350, and 503 from smallest to largest", exampleFuture: "Order integers and decimals on a number line", practiceTask: "Pick the larger number in three pairs.", exercisePrompt: "Which is larger: 48 or 84?", expectedAnswer: "84" },
    { strandIndex: 0, topic: "Addition Strategies", concept: "Addition combines two or more groups into a total sum.", exampleLittle: "Add 4 oranges + 3 oranges = 7", exampleYoung: "Add 245 + 138 using column carrying", exampleFuture: "Add multi-digit decimals and negative integers", practiceTask: "Solve three addition sums and check by counting on.", exercisePrompt: "What is 15 + 12?", expectedAnswer: "27" },
    { strandIndex: 0, topic: "Subtraction Strategies", concept: "Subtraction finds how many remain or the difference between two amounts.", exampleLittle: "Take 3 biscuits from 8 to leave 5", exampleYoung: "Subtract 412 - 175 with regrouping", exampleFuture: "Calculate net balances with positive and negative values", practiceTask: "Find the difference for three everyday stories.", exercisePrompt: "What is 30 - 12?", expectedAnswer: "18" },
    { strandIndex: 0, topic: "Skip Counting & Multiples", concept: "Skip counting builds equal-group fluency in 2s, 3s, 5s, and 10s.", exampleLittle: "Count pairs of shoes by 2s: 2, 4, 6, 8", exampleYoung: "List multiples of 6 and 8 up to 96", exampleFuture: "Find least common multiples of two numbers", practiceTask: "Chant and write the next five steps by 5s.", exercisePrompt: "What comes next: 5, 10, 15, ___?", expectedAnswer: "20" },
    { strandIndex: 0, topic: "Multiplication Facts", concept: "Multiplication represents equal groups added repeatedly.", exampleLittle: "3 plates with 2 bananas each = 6", exampleYoung: "Solve 7 × 8 using array models", exampleFuture: "Multiply two-digit numbers and algebraic terms", practiceTask: "Draw an array showing 4 rows of 3 dots.", exercisePrompt: "What is 6 × 4?", expectedAnswer: "24" },
    { strandIndex: 0, topic: "Division & Fair Sharing", concept: "Division splits a total evenly into equal groups.", exampleLittle: "Share 10 sweets equally between 2 friends", exampleYoung: "Divide 72 ÷ 9 and check with multiplication", exampleFuture: "Divide multi-digit numbers with remainders and decimals", practiceTask: "Share 12 counters equally among 4 groups.", exercisePrompt: "What is 18 ÷ 3?", expectedAnswer: "6" },
    { strandIndex: 0, topic: "Fractions of a Whole", concept: "Fractions describe equal parts of one whole shape or set.", exampleLittle: "Cut an orange into 2 equal halves", exampleYoung: "Compare 1/2, 1/3, and 3/4 on a fraction bar", exampleFuture: "Add and simplify unlike fractions", practiceTask: "Shade half of a rectangle and a circle.", exercisePrompt: "How many halves make one whole?", expectedAnswer: "2" },
    { strandIndex: 0, topic: "Decimals & Tenths", concept: "Decimals extend place value to tenths and hundredths.", exampleLittle: "Notice 1.5 cups means one whole and a half", exampleYoung: "Add 2.4 + 1.5 using tenths", exampleFuture: "Convert between fractions, decimals, and percentages", practiceTask: "Match 0.5 to its fraction form.", exercisePrompt: "What is 1.5 + 0.5?", expectedAnswer: "2" },
    { strandIndex: 0, topic: "Percentages & Discounts", concept: "Percent means out of every 100 parts.", exampleLittle: "100% means the whole set is complete", exampleYoung: "Find 50% and 25% of 40", exampleFuture: "Calculate percentage increases and market discounts", practiceTask: "Find 50% of 20.", exercisePrompt: "What is 50% of 20?", expectedAnswer: "10" },
    // Strand 1: Patterns and Relationships (11)
    { strandIndex: 1, topic: "Repeating Colour Patterns", concept: "Repeating patterns follow a core rule over and over.", exampleLittle: "Red, blue, red, blue bead necklace", exampleYoung: "Predict the 20th bead in a 3-colour Kente strip", exampleFuture: "Express periodic patterns using modulo rules", practiceTask: "Continue an ABAB pattern for four more steps.", exercisePrompt: "In A, B, A, B, what comes next?", expectedAnswer: "A" },
    { strandIndex: 1, topic: "Growing Number Sequences", concept: "Growing patterns change by a steady rule at each step.", exampleLittle: "Add 1 block to each stair: 1, 2, 3, 4", exampleYoung: "Find the rule in 3, 7, 11, 15", exampleFuture: "Write the nth-term rule for linear sequences", practiceTask: "Find the missing term in 2, 4, 6, __, 10.", exercisePrompt: "What is missing in 2, 4, 6, __, 10?", expectedAnswer: "8" },
    { strandIndex: 1, topic: "Odd & Even Numbers", concept: "Even numbers pair up cleanly; odd numbers always have 1 left over.", exampleLittle: "Pair 6 socks evenly; 5 leaves 1", exampleYoung: "Explain why even + odd is always odd", exampleFuture: "Prove parity rules using 2n and 2n + 1", practiceTask: "Sort 4, 7, 10, and 13 into odd and even.", exercisePrompt: "Is 14 odd or even?", expectedAnswer: "even" },
    { strandIndex: 1, topic: "Doubles & Halves", concept: "Doubling adds a number to itself; halving splits into two equal parts.", exampleLittle: "Double 3 fingers to get 6", exampleYoung: "Use doubles to solve 16 + 17 mentally", exampleFuture: "Apply scaling factors of 2 and 0.5", practiceTask: "Find the double of 5, 8, and 12.", exercisePrompt: "What is double 9?", expectedAnswer: "18" },
    { strandIndex: 1, topic: "Input-Output Function Machines", concept: "A function machine applies the same rule to every input.", exampleLittle: "Rule +2: put in 3, get out 5", exampleYoung: "Find the hidden rule when 4 → 12 and 5 → 15", exampleFuture: "Plot linear functions y = mx + c", practiceTask: "Apply the rule +5 to inputs 2, 4, and 6.", exercisePrompt: "If the rule is +5 and input is 7, what is the output?", expectedAnswer: "12" },
    { strandIndex: 1, topic: "Balancing Equations", concept: "Both sides of an equals sign hold the exact same value.", exampleLittle: "3 + 2 = 4 + 1 on a balance scale", exampleYoung: "Find the missing number in 18 + __ = 25", exampleFuture: "Solve two-step linear equations", practiceTask: "Balance 5 + 4 = 6 + __.", exercisePrompt: "Solve: 6 + x = 10. What is x?", expectedAnswer: "4" },
    { strandIndex: 1, topic: "Algebraic Variables", concept: "A letter stands for an unknown number in an expression.", exampleLittle: "If a box holds n apples and 2 more make 5, n = 3", exampleYoung: "Evaluate 2n + 1 when n = 4", exampleFuture: "Simplify like terms and solve 3x + 6 = 24", practiceTask: "Find the value of x + 3 when x = 5.", exercisePrompt: "If x = 5, what is x + 3?", expectedAnswer: "8" },
    { strandIndex: 1, topic: "Ratios & Proportions", concept: "Ratios compare two quantities cleanly in recipe or map scales.", exampleLittle: "1 cup rice to 2 cups water", exampleYoung: "Scale a fruit salad recipe for 8 friends", exampleFuture: "Solve direct proportion problems with unit rates", practiceTask: "Double a 1:2 mixture to make 2:__.", exercisePrompt: "If 1 bag holds 4 oranges, how many oranges are in 3 bags?", expectedAnswer: "12" },
    { strandIndex: 1, topic: "Factors & Primes", concept: "Factors divide a number evenly; primes have exactly two factors.", exampleLittle: "Arrange 6 tiles into 1×6 or 2×3", exampleYoung: "List all factors of 24", exampleFuture: "Find prime factorizations using factor trees", practiceTask: "List two factors of 10 besides 1 and 10.", exercisePrompt: "What is the smallest prime number?", expectedAnswer: "2" },
    { strandIndex: 1, topic: "Squares & Exponents", concept: "Squaring multiplies a number by itself.", exampleLittle: "3 rows of 3 tiles make a 9-tile square", exampleYoung: "Recognise 1, 4, 9, 16, 25 as square numbers", exampleFuture: "Evaluate powers and square roots", practiceTask: "Draw a 4×4 square grid and count the squares.", exercisePrompt: "What is 5 squared (5 × 5)?", expectedAnswer: "25" },
    { strandIndex: 1, topic: "Inequalities & Bounds", concept: "Inequalities show ranges that are larger or smaller than a limit.", exampleLittle: "More than 3 pencils means 4 or more", exampleYoung: "Write x < 10 for numbers under 10", exampleFuture: "Solve simple one-variable inequalities", practiceTask: "Name a whole number greater than 8 and less than 10.", exercisePrompt: "Which whole number is between 8 and 10?", expectedAnswer: "9" },
    // Strand 2: Geometry and Measurement (11)
    { strandIndex: 2, topic: "2D Shapes & Corners", concept: "Flat shapes are identified by their sides and corners.", exampleLittle: "Count 3 sides on a triangle and 4 on a square", exampleYoung: "Classify quadrilaterals and polygons", exampleFuture: "Calculate interior angles of polygons", practiceTask: "Count the sides on a pentagon.", exercisePrompt: "How many sides does a triangle have?", expectedAnswer: "3" },
    { strandIndex: 2, topic: "3D Solids Around Us", concept: "Solid shapes have faces, edges, and vertices in 3D space.", exampleLittle: "Match a football to a sphere and a tin to a cylinder", exampleYoung: "Count faces and edges on a cube", exampleFuture: "Calculate surface area and volume of prisms", practiceTask: "Find one cylinder and one cube in your room.", exercisePrompt: "How many faces does a cube have?", expectedAnswer: "6" },
    { strandIndex: 2, topic: "Symmetry & Mirror Lines", concept: "A line of symmetry splits a shape into two matching mirror halves.", exampleLittle: "Fold a paper heart cleanly in half", exampleYoung: "Count all lines of symmetry on a square", exampleFuture: "Identify rotational symmetry orders", practiceTask: "Check if the letter A has a vertical line of symmetry.", exercisePrompt: "How many halves does a line of symmetry make?", expectedAnswer: "2" },
    { strandIndex: 2, topic: "Measuring Length", concept: "Length measures how long or tall something is in cm and m.", exampleLittle: "Measure a pencil using paperclips or a ruler", exampleYoung: "Convert 2 metres into 200 centimetres", exampleFuture: "Convert km, m, cm, and mm accurately", practiceTask: "Measure a book's width to the nearest centimetre.", exercisePrompt: "How many centimetres are in 1 metre?", expectedAnswer: "100" },
    { strandIndex: 2, topic: "Measuring Mass", concept: "Mass tells how heavy an object is in grams and kilograms.", exampleLittle: "Compare a stone and a feather with your hands", exampleYoung: "Read a market scale in kilograms", exampleFuture: "Solve multi-step mass conversion word problems", practiceTask: "Name something heavier than a pencil.", exercisePrompt: "How many grams are in 1 kilogram?", expectedAnswer: "1000" },
    { strandIndex: 2, topic: "Measuring Capacity", concept: "Capacity measures how much liquid a container holds in ml and litres.", exampleLittle: "Compare a small spoon and a water bottle", exampleYoung: "Pour 500 ml twice to fill a 1-litre jug", exampleFuture: "Calculate volume of rectangular tanks in litres", practiceTask: "Estimate how many cups fill a 1-litre bottle.", exercisePrompt: "How many millilitres are in 1 litre?", expectedAnswer: "1000" },
    { strandIndex: 2, topic: "Telling Time", concept: "Clocks measure hours, minutes, and seconds through the day.", exampleLittle: "Read o'clock and half-past times", exampleYoung: "Calculate elapsed minutes between lessons", exampleFuture: "Use 24-hour transport timetables", practiceTask: "Say what time it is 1 hour after 9 o'clock.", exercisePrompt: "How many minutes are in 1 hour?", expectedAnswer: "60" },
    { strandIndex: 2, topic: "Ghanaian Cedis & Pesewas", concept: "Money helps us buy goods, add prices, and check change.", exampleLittle: "Recognise 1, 2, and 5 cedi notes", exampleYoung: "Calculate change from 20 cedis", exampleFuture: "Plan a weekly family market budget", practiceTask: "Find change from 10 cedis after spending 6 cedis.", exercisePrompt: "If you spend 6 cedis from 10 cedis, how many cedis remain?", expectedAnswer: "4" },
    { strandIndex: 2, topic: "Perimeter of Polygons", concept: "Perimeter is the total distance around the outside edge of a shape.", exampleLittle: "Walk along all four sides of a mat", exampleYoung: "Find the perimeter of a 5 cm by 3 cm rectangle", exampleFuture: "Calculate circumference and composite perimeters", practiceTask: "Add all four sides of a square with side 4 cm.", exercisePrompt: "What is the perimeter of a square with sides of 4 cm?", expectedAnswer: "16" },
    { strandIndex: 2, topic: "Area & Square Units", concept: "Area measures how much flat surface is covered inside a shape.", exampleLittle: "Cover a book with square sticky notes", exampleYoung: "Multiply length × width for a rectangle", exampleFuture: "Calculate areas of triangles and parallelograms", practiceTask: "Find the area of a 5 by 2 rectangle.", exercisePrompt: "What is the area of a 5 cm by 2 cm rectangle?", expectedAnswer: "10" },
    { strandIndex: 2, topic: "Angles & Turns", concept: "An angle measures the amount of turn between two lines.", exampleLittle: "Make a quarter turn like a square corner", exampleYoung: "Classify acute, right, and obtuse angles", exampleFuture: "Calculate unknown angles on straight lines and triangles", practiceTask: "Spot two right angles in your room.", exercisePrompt: "How many degrees are in a right angle?", expectedAnswer: "90" },
    // Strand 3: Mathematical Problem Solving (10)
    { strandIndex: 3, topic: "Word Problem Clues", concept: "Read carefully, underline numbers, and choose the right operation.", exampleLittle: "3 birds sit, 2 more land: add to get 5", exampleYoung: "Solve two-step market word problems", exampleFuture: "Model multi-step problems with equations", practiceTask: "Solve: Kofi has 9 books and gives 4 away.", exercisePrompt: "Kofi has 9 books and gives 4 away. How many remain?", expectedAnswer: "5" },
    { strandIndex: 3, topic: "Bar Charts & Tallies", concept: "Tally marks and bar charts organise survey answers visually.", exampleLittle: "Tally classmates' favourite fruits", exampleYoung: "Read scaled bar graphs where 1 box = 5 votes", exampleFuture: "Compare data sets using mean, median, and mode", practiceTask: "Count a tally group of one five-bar plus 2.", exercisePrompt: "What number does one tally bundle of five plus 2 equal?", expectedAnswer: "7" },
    { strandIndex: 3, topic: "Averages & Mean", concept: "The mean shares a total evenly across all items in a set.", exampleLittle: "Share 6 blocks equally between 2 towers → 3 each", exampleYoung: "Find the mean of 4, 6, and 8", exampleFuture: "Compare mean and median when outliers appear", practiceTask: "Find the mean of 2, 4, and 6.", exercisePrompt: "What is the average (mean) of 2, 4, and 6?", expectedAnswer: "4" },
    { strandIndex: 3, topic: "Probability & Chance", concept: "Chance describes whether an event is certain, likely, unlikely, or impossible.", exampleLittle: "Picking a red ball from a bag of only red balls is certain", exampleYoung: "Write coin-flip probability as 1/2", exampleFuture: "Compute compound probabilities from sample spaces", practiceTask: "State the chance of rolling a 7 on a standard 1–6 die.", exercisePrompt: "On a standard 1–6 die, is rolling a 7 certain or impossible?", expectedAnswer: "impossible" },
    { strandIndex: 3, topic: "Estimation & Rounding", concept: "Rounding gives a quick friendly number close to the exact value.", exampleLittle: "Is 19 closer to 10 or 20?", exampleYoung: "Round 348 to the nearest hundred", exampleFuture: "Estimate products and check reasonableness", practiceTask: "Round 28 to the nearest ten.", exercisePrompt: "What is 28 rounded to the nearest 10?", expectedAnswer: "30" },
    { strandIndex: 3, topic: "Coordinate Grids", concept: "Ordered pairs (x, y) locate points on a grid: along first, then up.", exampleLittle: "Find treasure at column 2, row 3", exampleYoung: "Plot vertices of a rectangle in quadrant 1", exampleFuture: "Plot points across all four quadrants", practiceTask: "In (3, 5), which number tells you how far right to move?", exercisePrompt: "In coordinates (3, 5), what is the x-coordinate?", expectedAnswer: "3" },
    { strandIndex: 3, topic: "Mental Maths Shortcuts", concept: "Break numbers into friendly tens to calculate faster in your head.", exampleLittle: "8 + 5 = 8 + 2 + 3 = 13", exampleYoung: "Compute 99 + 34 as 100 + 34 - 1", exampleFuture: "Use distributive property: 12 × 15 = 12×10 + 12×5", practiceTask: "Add 9 + 7 by making 10 first.", exercisePrompt: "What is 9 + 7?", expectedAnswer: "16" },
    { strandIndex: 3, topic: "Calendar & Elapsed Days", concept: "Calendars organise days into weeks, months, and years.", exampleLittle: "Count the 7 days of the week", exampleYoung: "Find how many days are in 3 weeks", exampleFuture: "Calculate days between dates across months", practiceTask: "How many days are in 2 weeks?", expectedAnswer: "14", exercisePrompt: "How many days are in 2 weeks?" },
    { strandIndex: 3, topic: "Symmetrical Kente Tessellations", concept: "Shapes tile a surface cleanly when they fit without gaps.", exampleLittle: "Tile squares side by side", exampleYoung: "Combine triangles and hexagons in patterns", exampleFuture: "Explain why regular pentagons leave gaps", practiceTask: "Name a 4-sided shape that tiles with zero gaps.", expectedAnswer: "square", exercisePrompt: "Name a shape with 4 equal sides that tiles with no gaps." },
    { strandIndex: 3, topic: "Logic & Deduction Puzzles", concept: "Eliminating impossible clues reveals the single true answer.", exampleLittle: "My number is after 4 and before 6", exampleYoung: "Solve 3-clue logic riddles", exampleFuture: "Use Venn diagrams and truth tables", practiceTask: "Find an even number between 5 and 7.", exercisePrompt: "Which even number is between 5 and 7?", expectedAnswer: "6" },
  ],
  "science-stem": [
    // Strand 0: Scientific Inquiry (11)
    { strandIndex: 0, topic: "Observing with Five Senses", concept: "Scientists notice details safely using sight, hearing, smell, taste, and touch.", exampleLittle: "Describe a mango using sight and smell", exampleYoung: "Record observations vs guesses in a science log", exampleFuture: "Distinguish qualitative and quantitative observations", practiceTask: "List three observations about a leaf.", exercisePrompt: "Which sense helps you notice colour?", expectedAnswer: "sight" },
    { strandIndex: 0, topic: "Asking Testable Questions", concept: "Good science questions can be tested by observing or measuring.", exampleLittle: "Ask: Does a seed grow faster in light or dark?", exampleYoung: "Turn wonder questions into fair test hypotheses", exampleFuture: "Identify independent and dependent variables", practiceTask: "Write one testable question about water.", exercisePrompt: "What do scientists run to test an idea?", expectedAnswer: "experiment" },
    { strandIndex: 0, topic: "Sorting & Classifying", concept: "Grouping items by shared traits helps organise scientific data.", exampleLittle: "Sort objects into rough and smooth", exampleYoung: "Build a dichotomous key for leaves", exampleFuture: "Classify vertebrates and invertebrates systematically", practiceTask: "Group spoon, rock, and leaf into living or non-living.", exercisePrompt: "Is a rock living or non-living?", expectedAnswer: "non-living" },
    { strandIndex: 0, topic: "Fair Testing & Controls", concept: "In a fair test, change only one factor at a time while keeping others equal.", exampleLittle: "Give two plants equal soil, changing only water", exampleYoung: "Explain why two identical cups are needed", exampleFuture: "Design controlled experiments with repeat trials", practiceTask: "Name one thing to keep the same when testing plant growth.", exercisePrompt: "In a fair test, how many variables should you change at once?", expectedAnswer: "1" },
    { strandIndex: 0, topic: "Using Measurement Tools", concept: "Rulers, thermometers, and balances make observations accurate.", exampleLittle: "Use a ruler to measure leaf length", exampleYoung: "Read Celsius temperatures on a thermometer", exampleFuture: "Estimate measurement uncertainty and calibrate tools", practiceTask: "Name the tool used to measure temperature.", exercisePrompt: "What tool measures temperature?", expectedAnswer: "thermometer" },
    { strandIndex: 0, topic: "Predicting & Hypothesizing", concept: "A prediction uses clues to say what might happen before testing.", exampleLittle: "Predict whether a stone sinks or floats", exampleYoung: "Write If-Then predictions backed by reasons", exampleFuture: "Evaluate hypotheses against experimental evidence", practiceTask: "Predict if a wooden stick floats in water.", exercisePrompt: "Does a wooden stick float or sink in clean water?", expectedAnswer: "float" },
    { strandIndex: 0, topic: "Recording Science Data", concept: "Tables and charts keep measurements neat so patterns stand out.", exampleLittle: "Draw ticks for sunny vs rainy days", exampleYoung: "Build a bar graph of plant height over 4 weeks", exampleFuture: "Interpret scatter plots and trend lines", practiceTask: "Read a 3-day rain chart.", exercisePrompt: "If Monday had 2 cm rain and Tuesday had 3 cm, what is the total cm?", expectedAnswer: "5" },
    { strandIndex: 0, topic: "Lab & Everyday Safety", concept: "Never taste unknown items and always ask a trusted adult before testing.", exampleLittle: "Wash hands after handling soil", exampleYoung: "Keep water away from electrical outlets", exampleFuture: "Follow hazard symbols and lab safety rules", practiceTask: "Name one safety rule for science activities.", exercisePrompt: "What should you wash your hands with after touching garden soil?", expectedAnswer: "soap" },
    { strandIndex: 0, topic: "Evidence & Conclusions", concept: "Conclusions must match what your observations actually showed.", exampleLittle: "Say what happened after ice melted", exampleYoung: "Support claims with two measured facts", exampleFuture: "Identify bias or weak evidence in claims", practiceTask: "Explain why ice turns to water in warm sunlight.", exercisePrompt: "What does warm heat do to solid ice?", expectedAnswer: "melts" },
    { strandIndex: 0, topic: "Engineering Design Loop", concept: "Engineers ask, imagine, plan, build, test, and improve designs.", exampleLittle: "Build a paper bridge and test with coins", exampleYoung: "Improve a water filter prototype after testing", exampleFuture: "Optimize prototypes within cost and material limits", practiceTask: "Name the step after testing a prototype.", exercisePrompt: "After testing a design, what should engineers do?", expectedAnswer: "improve" },
    { strandIndex: 0, topic: "Introduction to Coding Logic", concept: "Computers follow exact step-by-step algorithms in order.", exampleLittle: "Give step-by-step directions to reach a chair", exampleYoung: "Use loops to repeat drawing steps", exampleFuture: "Trace conditional if/else logic and debugging", practiceTask: "Put wash, rinse, dry in the right order.", exercisePrompt: "What is a step-by-step set of instructions for a computer called?", expectedAnswer: "algorithm" },
    // Strand 1: Living Things (11)
    { strandIndex: 1, topic: "Living vs Non-Living Things", concept: "Living things grow, breathe, take in nutrients, and respond.", exampleLittle: "Compare a growing seedling and a plastic cup", exampleYoung: "Check all seven life processes", exampleFuture: "Compare cellular structures of organisms", practiceTask: "Identify whether a butterfly is living.", exercisePrompt: "Is a butterfly living or non-living?", expectedAnswer: "living" },
    { strandIndex: 1, topic: "Parts of a Plant", concept: "Roots absorb water, stems carry it up, and leaves catch sunlight.", exampleLittle: "Point to roots, stem, and leaves on a weed", exampleYoung: "Explain photosynthesis in green leaves", exampleFuture: "Trace xylem and phloem transport tissues", practiceTask: "Name the plant part underground.", exercisePrompt: "Which plant part absorbs water from soil?", expectedAnswer: "roots" },
    { strandIndex: 1, topic: "Seeds & Germination", concept: "Seeds sprout when water, warmth, and air reach the embryo inside.", exampleLittle: "Watch a bean sprout on damp cotton", exampleYoung: "Test how light affects seedling growth", exampleFuture: "Analyze seed dispersal methods across habitats", practiceTask: "List two needs for a seed to sprout.", exercisePrompt: "What does a dry seed need first to sprout?", expectedAnswer: "water" },
    { strandIndex: 1, topic: "Animal Habitats in Ghana", concept: "Habitats provide food, water, air, and shelter suited to each animal.", exampleLittle: "Match tilapia to river and goat to land", exampleYoung: "Compare savannah, rainforest, and lagoon habitats", exampleFuture: "Analyze how habitat loss affects biodiversity", practiceTask: "Name an animal suited to the ocean.", exercisePrompt: "Where does a sea turtle swim?", expectedAnswer: "ocean" },
    { strandIndex: 1, topic: "Food Chains & Energy", concept: "Plants capture sunlight energy, which passes to herbivores and predators.", exampleLittle: "Sun → Grass → Goat", exampleYoung: "Identify producers, consumers, and decomposers", exampleFuture: "Analyze energy pyramids and food web balance", practiceTask: "Name the producer in Grass → Rabbit → Hawk.", exercisePrompt: "In Grass → Goat → Lion, which is the plant producer?", expectedAnswer: "grass" },
    { strandIndex: 1, topic: "Pollinators & Flowers", concept: "Bees and butterflies carry pollen between flowers so fruit can form.", exampleLittle: "Watch bees visit hibiscus blossoms", exampleYoung: "Label flower petals, stamen, and pistil", exampleFuture: "Evaluate pollination's role in cocoa farming", practiceTask: "Name one insect that pollinates flowers.", exercisePrompt: "Which insect makes honey and helps pollinate flowers?", expectedAnswer: "bee" },
    { strandIndex: 1, topic: "Human Body & Organs", concept: "Brain, heart, lungs, and stomach each perform vital jobs inside you.", exampleLittle: "Feel your heartbeat after jumping", exampleYoung: "Trace oxygen through lungs and blood", exampleFuture: "Explain how body systems work together", practiceTask: "Name the organ that pumps blood.", exercisePrompt: "Which organ pumps blood around your body?", expectedAnswer: "heart" },
    { strandIndex: 1, topic: "Nutrition & Healthy Eating", concept: "Balanced meals give energy, body-building protein, and protective vitamins.", exampleLittle: "Pick a colourful fruit for snack time", exampleYoung: "Group yam, fish, and okra by food group", exampleFuture: "Design balanced daily nutrition plans", practiceTask: "Name a vitamin-rich fruit grown in Ghana.", exercisePrompt: "Which group of foods gives quick vitamins: fruits or stones?", expectedAnswer: "fruits" },
    { strandIndex: 1, topic: "Clean Hands & Microbes", concept: "Soap and clean water wash away tiny invisible germs.", exampleLittle: "Wash hands for 20 seconds before meals", exampleYoung: "Understand helpful vs harmful microbes", exampleFuture: "Explain hygiene and immune defence", practiceTask: "Name two times you must wash hands.", exercisePrompt: "What cleans germs off hands along with clean water?", expectedAnswer: "soap" },
    { strandIndex: 1, topic: "Life Cycles & Metamorphosis", concept: "Animals grow and change through predictable life stages.", exampleLittle: "Egg → Caterpillar → Chrysalis → Butterfly", exampleYoung: "Compare frog and bird life cycles", exampleFuture: "Explain complete vs incomplete metamorphosis", practiceTask: "Name the stage before a butterfly emerges.", exercisePrompt: "What does a tadpole grow into?", expectedAnswer: "frog" },
    { strandIndex: 1, topic: "Skeleton & Muscles", concept: "Bones protect organs and muscles pull bones so we can move.", exampleLittle: "Feel the hard bones in your forearm", exampleYoung: "Explain how pairs of muscles bend joints", exampleFuture: "Identify major bones and synovial joints", practiceTask: "Name the bone structure protecting your brain.", exercisePrompt: "What protects your brain inside your head?", expectedAnswer: "skull" },
    // Strand 2: Matter and Materials (11)
    { strandIndex: 2, topic: "Solids, Liquids & Gases", concept: "Solids keep shape, liquids pour to fit containers, gases spread freely.", exampleLittle: "Compare a block, water, and air in a balloon", exampleYoung: "Describe particle spacing in the 3 states", exampleFuture: "Explain phase changes using kinetic particle theory", practiceTask: "Give one example of a liquid.", exercisePrompt: "Which state of matter keeps its own shape?", expectedAnswer: "solid" },
    { strandIndex: 2, topic: "Melting & Freezing", concept: "Heat melts solids into liquids; cooling freezes liquids into solids.", exampleLittle: "Watch ice melt in a warm cup", exampleYoung: "Measure freezing and melting points of water", exampleFuture: "Graph heating curves and latent heat", practiceTask: "State the freezing temperature of water in °C.", exercisePrompt: "At how many degrees Celsius does pure water freeze?", expectedAnswer: "0" },
    { strandIndex: 2, topic: "Evaporation & Condensation", concept: "Liquid turns to vapour when heated and back to droplets when cooled.", exampleLittle: "Notice wet clothes drying in sunshine", exampleYoung: "Observe water drops forming on a cold bottle", exampleFuture: "Apply distillation and vapour pressure ideas", practiceTask: "Explain why puddles disappear on a sunny day.", exercisePrompt: "What process turns liquid puddle water into invisible vapour?", expectedAnswer: "evaporation" },
    { strandIndex: 2, topic: "Mixtures & Separating", concept: "Mixtures can be separated by sieving, filtering, or evaporation.", exampleLittle: "Use a sieve to separate pebbles from sand", exampleYoung: "Separate salt from water by evaporation", exampleFuture: "Choose filtration, magnetism, or chromatography", practiceTask: "Name how to pull iron nails out of sand.", exercisePrompt: "What tool separates iron nails from dry sand?", expectedAnswer: "magnet" },
    { strandIndex: 2, topic: "Solutions & Dissolving", concept: "Soluble solids like sugar disappear evenly into water to form a solution.", exampleLittle: "Stir sugar into warm water", exampleYoung: "Compare soluble salt with insoluble sand", exampleFuture: "Test how temperature affects solubility", practiceTask: "Check whether sand dissolves in water.", exercisePrompt: "Does salt dissolve in warm water: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 2, topic: "Properties of Materials", concept: "Materials are chosen for strength, flexibility, waterproofing, or transparency.", exampleLittle: "Glass lets light in; raincoat blocks rain", exampleYoung: "Test materials for electrical conductivity", exampleFuture: "Match polymers, metals, and ceramics to engineering uses", practiceTask: "Name a transparent material used in windows.", exercisePrompt: "Which material is transparent for windows?", expectedAnswer: "glass" },
    { strandIndex: 2, topic: "Floating & Sinking", concept: "Objects float when buoyant force from water supports their weight.", exampleLittle: "Test a leaf vs a coin in a bowl", exampleYoung: "Shape clay into a boat so it floats", exampleFuture: "Calculate density = mass ÷ volume", practiceTask: "Predict if a coin sinks or floats.", exercisePrompt: "Does a heavy metal coin float or sink in water?", expectedAnswer: "sink" },
    { strandIndex: 2, topic: "Magnets & Poles", concept: "Magnets attract iron and steel; opposite poles attract, like poles repel.", exampleLittle: "Test which desk items stick to a magnet", exampleYoung: "Explore North and South poles on bar magnets", exampleFuture: "Map magnetic field lines and electromagnets", practiceTask: "Name a metal attracted to magnets.", exercisePrompt: "Do opposite magnetic poles (N and S) attract or repel?", expectedAnswer: "attract" },
    { strandIndex: 2, topic: "Simple Electric Circuits", concept: "Electricity flows only around a complete closed loop.", exampleLittle: "Trace wire from battery to torch bulb", exampleYoung: "Build a switch to open and close a circuit", exampleFuture: "Compare series and parallel circuits", practiceTask: "Check what happens if one wire breaks.", exercisePrompt: "Does a bulb light in an open or closed circuit?", expectedAnswer: "closed" },
    { strandIndex: 2, topic: "Light & Shadows", concept: "Shadows form when opaque objects block straight rays of light.", exampleLittle: "Make hand shadows on a sunny wall", exampleYoung: "Measure how shadow length changes by hour", exampleFuture: "Explain reflection and refraction laws", practiceTask: "Name what is needed to make a shadow.", exercisePrompt: "What happens when an opaque object blocks light?", expectedAnswer: "shadow" },
    { strandIndex: 2, topic: "Sound & Vibrations", concept: "Vibrating objects create sound waves that travel to our ears.", exampleLittle: "Feel a drumhead vibrate when tapped", exampleYoung: "Explore high pitch vs low pitch strings", exampleFuture: "Relate frequency and amplitude to pitch and loudness", practiceTask: "Tap a spoon gently and listen.", exercisePrompt: "What causes a drum to make sound?", expectedAnswer: "vibrations" },
    // Strand 3: Earth, Environment and Technology (10)
    { strandIndex: 3, topic: "The Water Cycle", concept: "Sun heat evaporates water into clouds that rain back onto rivers and farms.", exampleLittle: "Follow a raindrop from cloud to river", exampleYoung: "Label evaporation, condensation, precipitation", exampleFuture: "Analyze watershed conservation in West Africa", practiceTask: "Name the stage where rain falls from clouds.", exercisePrompt: "What powers evaporation in the water cycle?", expectedAnswer: "sun" },
    { strandIndex: 3, topic: "Weather & Ghana Seasons", concept: "Ghana experiences rainy seasons and dry Harmattan winds.", exampleLittle: "Pick clothes for rainy vs sunny days", exampleYoung: "Track daily temperature and wind direction", exampleFuture: "Explain monsoon and Harmattan air masses", practiceTask: "Name a tool used on rainy walks.", exercisePrompt: "Which wind brings dry dusty air during Ghana's dry season?", expectedAnswer: "harmattan" },
    { strandIndex: 3, topic: "Soil, Rocks & Compost", concept: "Soil holds minerals, air, water, and decayed plant matter for crops.", exampleLittle: "Compare sandy soil and dark garden soil", exampleYoung: "Build a layered mini compost jar", exampleFuture: "Prevent soil erosion and test pH", practiceTask: "Name something organic you can compost.", exercisePrompt: "Which soil layer helps plants grow best?", expectedAnswer: "topsoil" },
    { strandIndex: 3, topic: "Solar & Renewable Energy", concept: "Sunlight, wind, and flowing water generate clean renewable electricity.", exampleLittle: "Notice how solar panels soak up sunshine", exampleYoung: "Compare solar lamps with disposable batteries", exampleFuture: "Evaluate hydroelectric and solar grids in Ghana", practiceTask: "Name the energy source for solar panels.", exercisePrompt: "What natural source powers solar panels?", expectedAnswer: "sunlight" },
    { strandIndex: 3, topic: "Day, Night & Our Solar System", concept: "Earth spins every 24 hours for day and night while orbiting the Sun.", exampleLittle: "See how the Moon reflects sunlight", exampleYoung: "Name all 8 planets around the Sun", exampleFuture: "Explain seasons from Earth's axial tilt", practiceTask: "State how many hours are in one full Earth spin.", exercisePrompt: "How many hours does Earth take to spin once?", expectedAnswer: "24" },
    { strandIndex: 3, topic: "Forces, Push & Pull", concept: "Forces push or pull objects to start, stop, speed up, or change direction.", exampleLittle: "Push a toy car vs pull a wagon", exampleYoung: "Notice how friction slows sliding shoes", exampleFuture: "Calculate net force, gravity, and acceleration", practiceTask: "Name a pull force you use when tying shoes.", exercisePrompt: "What force pulls dropped objects down toward Earth?", expectedAnswer: "gravity" },
    { strandIndex: 3, topic: "Simple Machines", concept: "Levers, wheels, ramps, and pulleys make heavy work easier.", exampleLittle: "Roll a wheel instead of dragging a box", exampleYoung: "Identify lever, pulley, and inclined plane", exampleFuture: "Compute mechanical advantage of levers and pulleys", practiceTask: "Name a simple machine on a bicycle.", exercisePrompt: "Is a ramp an inclined plane or a magnet?", expectedAnswer: "inclined plane" },
    { strandIndex: 3, topic: "Reduce, Reuse & Recycle", concept: "Sorting waste and reusing jars protects rivers, beaches, and wildlife.", exampleLittle: "Put wrappers into the bin every time", exampleYoung: "Sort paper, plastic, metal, and compost", exampleFuture: "Audit school plastic use and design circular solutions", practiceTask: "Name one item you can reuse at home.", exercisePrompt: "What are the three Rs for caring for Earth: Reduce, Reuse, and ___?", expectedAnswer: "recycle" },
    { strandIndex: 3, topic: "Clean Water & Sanitation", concept: "Filtering, boiling, and covering water keeps drinking water safe.", exampleLittle: "Keep drinking cups covered from dust", exampleYoung: "Build a sand-and-gravel water filter model", exampleFuture: "Understand municipal water treatment stages", practiceTask: "Name one way to make doubtful water safer.", exercisePrompt: "Should drinking water be clean and covered or muddy?", expectedAnswer: "clean" },
    { strandIndex: 3, topic: "Useful Everyday Technology", concept: "Tools and digital devices help communities communicate, farm, and learn.", exampleLittle: "Spot safe ways tablets help with reading", exampleYoung: "Compare historical vs modern communication tools", exampleFuture: "Assess responsible technology and privacy", practiceTask: "Name one technology that helps farmers or teachers.", exercisePrompt: "Is a solar water pump a helpful technology: yes or no?", expectedAnswer: "yes" },
  ],
  "language-literacy": [
    // Strand 0: Oral Language and Phonics (11)
    { strandIndex: 0, topic: "Short Vowel Sounds", concept: "Short vowels /æ/, /e/, /ɪ/, /ɒ/, /ʌ/ appear in CVC words like cat and cup.", exampleLittle: "Sound out c-a-t and s-u-n", exampleYoung: "Sort multisyllable words by short vowel sound", exampleFuture: "Analyze stressed vs schwa vowel sounds", practiceTask: "Say three CVC words with short /æ/.", exercisePrompt: "Which vowel is in the middle of 'sun'?", expectedAnswer: "u" },
    { strandIndex: 0, topic: "Consonant Sounds & Digraphs", concept: "Two letters like sh, ch, th, and ng team up to make one distinct sound.", exampleLittle: "Hear /ʃ/ in ship and fish", exampleYoung: "Distinguish /θ/ in thin from /ð/ in this", exampleFuture: "Apply digraph spelling patterns in academic words", practiceTask: "Underline the digraph in 'chair'.", exercisePrompt: "Which two letters make the starting sound in 'ship'?", expectedAnswer: "sh" },
    { strandIndex: 0, topic: "Initial Consonant Blends", concept: "Blends like bl, cr, st, and tr smoothly glide two consonants together.", exampleLittle: "Blend d-r into drum and t-r into tree", exampleYoung: "Spell 3-letter blends like str and spl", exampleFuture: "Decode complex scientific prefixes and clusters", practiceTask: "Say 'frog' slowly and hear both f and r.", exercisePrompt: "Which blend starts the word 'tree'?", expectedAnswer: "tr" },
    { strandIndex: 0, topic: "Long Vowels & Magic E", concept: "A silent final e often helps the earlier vowel say its letter name.", exampleLittle: "Turn cap into cape and kit into kite", exampleYoung: "Compare ai/ay, ee/ea, and oa/o_e spellings", exampleFuture: "Apply vowel team rules across advanced vocabulary", practiceTask: "Change 'tap' by adding a final e.", exercisePrompt: "What word do you get when you add 'e' to 'kit'?", expectedAnswer: "kite" },
    { strandIndex: 0, topic: "Rhyming & Word Families", concept: "Rhyming words share the same ending sound pattern.", exampleLittle: "Match cat, hat, and mat", exampleYoung: "Write a 4-line rhyming poem", exampleFuture: "Analyze rhyme scheme and rhythm in poetry", practiceTask: "Say two words that rhyme with 'sun'.", exercisePrompt: "Name a word that rhymes with 'cat' using the letter b.", expectedAnswer: "bat" },
    { strandIndex: 0, topic: "Syllables & Word Beats", concept: "Syllables are the rhythmic beats or vowel chunks inside a word.", exampleLittle: "Clap ba-na-na (3 beats)", exampleYoung: "Divide words into open and closed syllables", exampleFuture: "Use syllable stress for accurate pronunciation", practiceTask: "Clap the syllables in 'mango'.", exercisePrompt: "How many syllables are in 'mango'?", expectedAnswer: "2" },
    { strandIndex: 0, topic: "Listening & Following Directions", concept: "Active listening catches key sequence words like first, next, and finally.", exampleLittle: "Follow a 2-step classroom instruction", exampleYoung: "Summarize a spoken announcement accurately", exampleFuture: "Take structured notes during an oral presentation", practiceTask: "Listen carefully to a partner's 3-step instruction.", exercisePrompt: "Which word signals the last step: first or finally?", expectedAnswer: "finally" },
    { strandIndex: 0, topic: "Polite Speaking & Turn-Taking", concept: "Clear voices, eye contact, and taking turns help every conversation.", exampleLittle: "Say please, thank you, and excuse me", exampleYoung: "Ask follow-up questions in group discussions", exampleFuture: "Deliver persuasive speeches respectfully", practiceTask: "Practise greeting a friend politely.", exercisePrompt: "What polite phrase do we say when someone helps us?", expectedAnswer: "thank you" },
    { strandIndex: 0, topic: "R-Controlled Vowels", concept: "When r follows a vowel (ar, er, ir, or, ur), it shapes the vowel sound.", exampleLittle: "Read star, car, and corn aloud", exampleYoung: "Sort words spelled er, ir, and ur", exampleFuture: "Master r-controlled spellings in multisyllable words", practiceTask: "Read 'star' and listen to /ɑː/.", exercisePrompt: "Which two letters make the sound in 'car'?", expectedAnswer: "ar" },
    { strandIndex: 0, topic: "Diphthongs oi, oy, ou, ow", concept: "Diphthongs glide smoothly from one vowel sound to another.", exampleLittle: "Hear /ɔɪ/ in boy and coin", exampleYoung: "Choose oi (middle) vs oy (end) spellings", exampleFuture: "Decode complex diphthong words fluently", practiceTask: "Pick the spelling at the end of 'toy'.", exercisePrompt: "Which vowel team finishes 'boy'?", expectedAnswer: "oy" },
    { strandIndex: 0, topic: "Oral Storytelling Traditions", concept: "Storytellers use expression, pacing, and vivid voices to bring tales alive.", exampleLittle: "Retell a favourite Ananse scene", exampleYoung: "Tell a 3-part story with clear voice changes", exampleFuture: "Analyze oral storytelling craft and proverbs", practiceTask: "Tell a two-sentence story with an expressive voice.", exercisePrompt: "What helps make an oral story exciting: mumbled speed or clear expression?", expectedAnswer: "clear expression" },
    // Strand 1: Reading and Comprehension (11)
    { strandIndex: 1, topic: "Print Concepts & Direction", concept: "English text reads left to right, top to bottom, with spaces between words.", exampleLittle: "Point under each word as you read aloud", exampleYoung: "Use headings, captions, and glossaries", exampleFuture: "Navigate multi-column academic articles", practiceTask: "Track a short sentence with your finger.", exercisePrompt: "Which direction do we read English words: left to right or bottom to top?", expectedAnswer: "left to right" },
    { strandIndex: 1, topic: "High-Frequency Sight Words", concept: "Recognising common words quickly makes reading smooth and joyful.", exampleLittle: "Read the, and, is, you, said instantly", exampleYoung: "Read irregular words like because and through", exampleFuture: "Master academic transition words effortlessly", practiceTask: "Spot 'because' in a short paragraph.", exercisePrompt: "Which is a sight word: the or xylophone?", expectedAnswer: "the" },
    { strandIndex: 1, topic: "Finding the Main Idea", concept: "The main idea tells what most sentences in a passage are about.", exampleLittle: "Name what a 3-sentence story is mostly about", exampleYoung: "Distinguish main idea from supporting details", exampleFuture: "Synthesize central arguments across paragraphs", practiceTask: "Read a short paragraph and state its topic in 5 words.", exercisePrompt: "What tells what an entire paragraph is mostly about?", expectedAnswer: "main idea" },
    { strandIndex: 1, topic: "Story Characters & Setting", concept: "Characters are who is in the story; setting is where and when it happens.", exampleLittle: "Name the animal and place in a picture book", exampleYoung: "Explain how setting affects a character's choices", exampleFuture: "Analyze character motivation and conflict", practiceTask: "Identify the setting of a morning market story.", exercisePrompt: "Which story element tells where and when a story happens?", expectedAnswer: "setting" },
    { strandIndex: 1, topic: "Sequence of Events", concept: "Stories unfold in order: beginning, middle, and ending.", exampleLittle: "Put waking up, brushing teeth, and school in order", exampleYoung: "Use sequence words: first, then, next, finally", exampleFuture: "Analyze flashbacks and cause-and-effect chains", practiceTask: "Order 3 steps of planting a seed.", exercisePrompt: "What part of a story comes last: beginning or ending?", expectedAnswer: "ending" },
    { strandIndex: 1, topic: "Making Predictions & Inferences", concept: "Readers combine text clues with what they know to infer hidden meaning.", exampleLittle: "Guess what happens if dark rainclouds gather", exampleYoung: "Quote one clue from a text to support an inference", exampleFuture: "Evaluate implicit bias and subtle tone", practiceTask: "Infer why Ama picked up an umbrella.", exercisePrompt: "What two things make an inference: text clues and your own ___?", expectedAnswer: "knowledge" },
    { strandIndex: 1, topic: "Fact vs Opinion", concept: "Facts can be checked and proven; opinions share personal feelings.", exampleLittle: "'Mangoes are orange' vs 'Mangoes are the tastiest'", exampleYoung: "Sort five sentences into facts and opinions", exampleFuture: "Spot opinion disguised as fact in media reports", practiceTask: "Check if 'Accra is the capital of Ghana' is a fact.", exercisePrompt: "Is 'Accra is the capital of Ghana' a fact or an opinion?", expectedAnswer: "fact" },
    { strandIndex: 1, topic: "Reading Fluency & Expression", concept: "Fluent readers group words into smooth phrases and pause at punctuation.", exampleLittle: "Pause neatly at every full stop", exampleYoung: "Match your voice to question marks and exclamation marks", exampleFuture: "Adjust reading pace for dense informational texts", practiceTask: "Read a question sentence with rising tone.", exercisePrompt: "Which mark tells your voice to rise for a question?", expectedAnswer: "?" },
    { strandIndex: 1, topic: "Cause and Effect", concept: "A cause explains why something happened; an effect is the result.", exampleLittle: "It rained (cause), so the yard got wet (effect)", exampleYoung: "Spot signal words like because, so, and therefore", exampleFuture: "Trace multi-factor causes in historical texts", practiceTask: "Identify the cause in 'He studied hard, so he improved.'", exercisePrompt: "Which word often introduces a cause: because or blue?", expectedAnswer: "because" },
    { strandIndex: 1, topic: "Summarizing Texts", concept: "A summary retells only the most important points in your own words.", exampleLittle: "Retell a story in one short sentence", exampleYoung: "Use Somebody-Wanted-But-So-Then", exampleFuture: "Write concise objective abstracts", practiceTask: "Summarize a 4-sentence story in 1 sentence.", exercisePrompt: "Should a summary be shorter or longer than the full book?", expectedAnswer: "shorter" },
    { strandIndex: 1, topic: "Media Literacy & Reliable Sources", concept: "Always check who wrote information, when it was updated, and what evidence backs it.", exampleLittle: "Ask a trusted adult before believing wild claims", exampleYoung: "Compare two articles on the same science topic", exampleFuture: "Verify primary sources, data, and author expertise", practiceTask: "Name one sign of a trustworthy source.", exercisePrompt: "What supports a reliable scientific article: evidence or rumours?", expectedAnswer: "evidence" },
    // Strand 2: Writing (11)
    { strandIndex: 2, topic: "Letter Formation & Spacing", concept: "Neat letters sit cleanly on the line with finger spaces between words.", exampleLittle: "Trace tall, short, and tail letters neatly", exampleYoung: "Join cursive strokes smoothly", exampleFuture: "Format typed and handwritten essays cleanly", practiceTask: "Write your first name with even spaces.", exercisePrompt: "What should separate every written word?", expectedAnswer: "space" },
    { strandIndex: 2, topic: "Capital Letters & Full Stops", concept: "Every sentence begins with a capital letter and ends with punctuation.", exampleLittle: "Fix: 'the dog ran' → 'The dog ran.'", exampleYoung: "Capitalize days, months, and Ghanaian place names", exampleFuture: "Use semicolons, colons, and dialogue punctuation", practiceTask: "Add a capital and full stop to 'ama reads books'.", exercisePrompt: "What kind of letter starts every sentence?", expectedAnswer: "capital" },
    { strandIndex: 2, topic: "Building Complete Sentences", concept: "A complete sentence names a subject (who/what) and an action (predicate).", exampleLittle: "Match 'The cat' + 'sleeps on the mat.'", exampleYoung: "Combine short sentences with and, but, because", exampleFuture: "Vary simple, compound, and complex sentences", practiceTask: "Write one complete sentence about a bird.", exercisePrompt: "Is 'Runs fast' a complete sentence: yes or no?", expectedAnswer: "no" },
    { strandIndex: 2, topic: "Nouns, Verbs & Adjectives", concept: "Nouns name things, verbs show action, and adjectives describe nouns.", exampleLittle: "Spot the action word in 'The goat jumps.'", exampleYoung: "Upgrade plain nouns with vivid adjectives", exampleFuture: "Use adverbs, prepositions, and active voice", practiceTask: "Pick an adjective to describe a mango.", exercisePrompt: "In 'The red ball bounces', which word is the verb?", expectedAnswer: "bounces" },
    { strandIndex: 2, topic: "Paragraph Structure", concept: "A strong paragraph opens with a topic sentence followed by supporting details.", exampleLittle: "Write 3 sentences all about one pet", exampleYoung: "Organise topic sentence, 3 details, closing line", exampleFuture: "Connect multi-paragraph essays with smooth transitions", practiceTask: "Write a 3-sentence paragraph about your favourite fruit.", exercisePrompt: "Which sentence introduces the main point of a paragraph?", expectedAnswer: "topic sentence" },
    { strandIndex: 2, topic: "Narrative Story Writing", concept: "Stories come alive with vivid characters, sensory settings, and clear resolution.", exampleLittle: "Draw and caption a 3-picture story", exampleYoung: "Add dialogue with quotation marks", exampleFuture: "Build tension, pacing, and theme in short fiction", practiceTask: "Write an opening line introducing a curious explorer.", exercisePrompt: "What punctuation marks surround spoken dialogue?", expectedAnswer: "quotation marks" },
    { strandIndex: 2, topic: "Informational Writing", concept: "Informational writing teaches true facts clearly using headings and examples.", exampleLittle: "Write 2 facts about frogs", exampleYoung: "Write a short report on cocoa farming", exampleFuture: "Write cited research summaries with charts", practiceTask: "Write two true facts about the Sun.", exercisePrompt: "Does informational writing share made-up fairy tales or true facts?", expectedAnswer: "true facts" },
    { strandIndex: 2, topic: "Persuasive Arguments", concept: "Persuasive writing states a clear opinion backed by strong reasons.", exampleLittle: "'We should plant trees because they give shade.'", exampleYoung: "Write a letter suggesting a new library shelf", exampleFuture: "Address counterarguments with evidence", practiceTask: "Give one reason why reading daily helps.", exercisePrompt: "What makes an opinion persuasive: reasons or shouting?", expectedAnswer: "reasons" },
    { strandIndex: 2, topic: "Friendly Letters & Emails", concept: "Letters include a greeting, friendly body paragraphs, and a warm closing.", exampleLittle: "Write 'Dear Grandma,' on a card", exampleYoung: "Format date, salutation, body, and sign-off", exampleFuture: "Adapt tone for formal vs informal letters", practiceTask: "Write a friendly greeting for a thank-you note.", exercisePrompt: "What comes at the start of a letter: greeting or signature?", expectedAnswer: "greeting" },
    { strandIndex: 2, topic: "Editing & Proofreading", concept: "Good writers reread to fix spelling, punctuation, and clarity.", exampleLittle: "Check capital letter and full stop on your line", exampleYoung: "Use a 4-point CUPS checklist", exampleFuture: "Revise structure, word precision, and conciseness", practiceTask: "Spot the missing capital in 'kofi likes maths.'", exercisePrompt: "What should 'kofi' start with as a name?", expectedAnswer: "K" },
    { strandIndex: 2, topic: "Spelling Patterns & Suffixes", concept: "Prefixes and suffixes like un-, re-, -ing, and -ed change word meaning or tense.", exampleLittle: "Add -s to make cats and dogs", exampleYoung: "Build unhappy and helpful from base words", exampleFuture: "Apply Greek and Latin roots to decode long words", practiceTask: "Add -ed to 'play'.", exercisePrompt: "What is 'play' in the past tense with -ed?", expectedAnswer: "played" },
    // Strand 3: Vocabulary and Communication (10)
    { strandIndex: 3, topic: "Synonyms & Shades of Meaning", concept: "Synonyms share similar meanings with slightly different strengths.", exampleLittle: "Match happy with glad", exampleYoung: "Order warm, hot, scorching by intensity", exampleFuture: "Choose precise synonyms for formal essays", practiceTask: "Name a synonym for 'big'.", exercisePrompt: "Which word means nearly the same as 'happy': glad or sad?", expectedAnswer: "glad" },
    { strandIndex: 3, topic: "Antonyms & Opposites", concept: "Antonyms are words with opposite meanings.", exampleLittle: "Pair hot with cold and up with down", exampleYoung: "Use antonyms as context clues", exampleFuture: "Contrast nuances in persuasive writing", practiceTask: "Give the opposite of 'fast'.", exercisePrompt: "What is the opposite of 'tall'?", expectedAnswer: "short" },
    { strandIndex: 3, topic: "Context Clues", concept: "Surrounding words help you figure out the meaning of an unfamiliar word.", exampleLittle: "Guess 'gigantic' from 'as huge as an elephant'", exampleYoung: "Use definition and contrast clues in sentences", exampleFuture: "Decode specialized vocabulary without interrupting reading", practiceTask: "Use context to define 'parched' in 'parched dry soil'.", exercisePrompt: "In 'parched dry soil', does 'parched' mean wet or dry?", expectedAnswer: "dry" },
    { strandIndex: 3, topic: "Compound Words", concept: "Compound words join two smaller words to make one new meaning.", exampleLittle: "sun + flower = sunflower", exampleYoung: "Break rainbow, classroom, and football into parts", exampleFuture: "Distinguish closed, open, and hyphenated compounds", practiceTask: "Join 'rain' and 'bow'.", exercisePrompt: "What compound word is made from 'sun' and 'shine'?", expectedAnswer: "sunshine" },
    { strandIndex: 3, topic: "Homophones & Word Choice", concept: "Homophones sound alike but have different spellings and meanings.", exampleLittle: "Distinguish sun and son", exampleYoung: "Use their, there, and they're correctly", exampleFuture: "Master affect/effect and principle/principal", practiceTask: "Choose the right word: 'I see the blue ___' (sea/see).", exercisePrompt: "Which spelling means the ocean: sea or see?", expectedAnswer: "sea" },
    { strandIndex: 3, topic: "Prefixes un-, re-, dis-", concept: "Prefixes attach to the front of a word to flip or repeat its meaning.", exampleLittle: "un + tie = untie", exampleYoung: "Explain how 're-' means 'again' in reread", exampleFuture: "Decode unfamiliar words with multiple affixes", practiceTask: "Explain what 'rewrite' means.", exercisePrompt: "What does the prefix 're-' mean in 'reread'?", expectedAnswer: "again" },
    { strandIndex: 3, topic: "Similes & Vivid Imagery", concept: "Similes compare two different things using 'like' or 'as'.", exampleLittle: "'As fast as a cheetah'", exampleYoung: "Write two similes describing rain", exampleFuture: "Compare similes, metaphors, and personification", practiceTask: "Complete: As bright as the ___.", exercisePrompt: "Which two words usually signal a simile: like/as or and/but?", expectedAnswer: "like/as" },
    { strandIndex: 3, topic: "Dictionary & Alphabetical Order", concept: "Dictionaries list words alphabetically with pronunciation and definitions.", exampleLittle: "Put Apple, Ball, Cat in A-B-C order", exampleYoung: "Use guide words at the top of dictionary pages", exampleFuture: "Check parts of speech and etymology", practiceTask: "Which comes first alphabetically: Mango or Melon?", exercisePrompt: "Which comes first alphabetically: Dog or Cat?", expectedAnswer: "Cat" },
    { strandIndex: 3, topic: "Idioms & Everyday Proverbs", concept: "Idioms and proverbs express wisdom beyond literal word meanings.", exampleLittle: "'A piece of cake' means very easy", exampleYoung: "Connect Ghanaian proverbs to everyday choices", exampleFuture: "Interpret figurative expressions in literature", practiceTask: "Explain what 'lend a hand' means.", exercisePrompt: "Does 'lend a hand' mean help someone or clap?", expectedAnswer: "help" },
    { strandIndex: 3, topic: "Academic & Science Vocabulary", concept: "Exact terms like observe, measure, and compare make explanations clear.", exampleLittle: "Use 'observe' when looking closely", exampleYoung: "Use 'predict' and 'evidence' in science notes", exampleFuture: "Integrate precise cross-curricular terminology", practiceTask: "Use 'compare' in one sentence.", exercisePrompt: "Which word means 'to look closely and notice': observe or ignore?", expectedAnswer: "observe" },
  ],
  "creative-arts": [
    // Strand 0: Visual Arts (11)
    { strandIndex: 0, topic: "Primary & Secondary Colours", concept: "Red, yellow, and blue mix to create orange, green, and purple.", exampleLittle: "Mix yellow and blue paint to discover green", exampleYoung: "Build a 6-part colour wheel", exampleFuture: "Explore warm/cool contrast and complementary palettes", practiceTask: "Name the colour made from red and yellow.", exercisePrompt: "What colour do red and yellow make when mixed?", expectedAnswer: "orange" },
    { strandIndex: 0, topic: "Lines, Curves & Spirals", concept: "Straight, wavy, zigzag, and spiral lines express movement and mood.", exampleLittle: "Draw wavy ocean lines and sharp mountain zigzags", exampleYoung: "Use cross-hatching to show shadow", exampleFuture: "Compose dynamic contour drawings", practiceTask: "Draw three different kinds of lines.", exercisePrompt: "Name a sharp back-and-forth line pattern.", expectedAnswer: "zigzag" },
    { strandIndex: 0, topic: "Geometric & Organic Shapes", concept: "Geometric shapes have crisp edges; organic shapes mirror leaves and clouds.", exampleLittle: "Build a house out of triangles and squares", exampleYoung: "Layer organic leaf silhouettes", exampleFuture: "Balance positive and negative space", practiceTask: "Spot two geometric shapes in your classroom.", exercisePrompt: "Is a cloud an organic or geometric shape?", expectedAnswer: "organic" },
    { strandIndex: 0, topic: "Texture in Art", concept: "Texture is how a surface looks or feels: smooth, rough, bumpy, or soft.", exampleLittle: "Make a crayon leaf rubbing", exampleYoung: "Create collage textures from paper and cloth", exampleFuture: "Combine implied and tactile textures", practiceTask: "Make a rubbing over a coin or bark.", exercisePrompt: "Does tree bark usually feel smooth or rough?", expectedAnswer: "rough" },
    { strandIndex: 0, topic: "Light, Shade & Value", concept: "Adding white makes light tints; adding dark makes deep shades.", exampleLittle: "Shade a circle to look like a round ball", exampleYoung: "Create a 5-step light-to-dark value scale", exampleFuture: "Render 3D form with highlight, midtone, and cast shadow", practiceTask: "Press lightly then firmly with a pencil.", exercisePrompt: "What colour makes paint lighter when mixed in?", expectedAnswer: "white" },
    { strandIndex: 0, topic: "Portrait & Proportion", concept: "Portraits capture facial features, expression, and personality.", exampleLittle: "Draw a joyful self-portrait with smiling eyes", exampleYoung: "Place eyes halfway down the head oval", exampleFuture: "Study gesture and expressive portraiture", practiceTask: "Draw your smiling self-portrait.", exercisePrompt: "What kind of picture shows a person's face and expression?", expectedAnswer: "portrait" },
    { strandIndex: 0, topic: "Landscape & Horizon Line", concept: "Landscapes show foreground, midground, and background meeting the sky.", exampleLittle: "Draw green hills under a bright sky", exampleYoung: "Make distant trees smaller for depth", exampleFuture: "Apply one-point linear perspective", practiceTask: "Point to the horizon line where sky meets land.", exercisePrompt: "What is the line where the sky appears to meet the earth?", expectedAnswer: "horizon" },
    { strandIndex: 0, topic: "Kente & Adinkra Pattern Art", concept: "Ghanaian weavers and stamp makers repeat geometric motifs with meaning.", exampleLittle: "Colour an alternating Kente strip", exampleYoung: "Design a symmetrical stamped border", exampleFuture: "Research symbolism in traditional textiles", practiceTask: "Create a repeating 2-colour strip pattern.", exercisePrompt: "What traditional woven Ghanaian cloth uses bright patterned strips?", expectedAnswer: "kente" },
    { strandIndex: 0, topic: "Paper Collage & Mosaic", concept: "Cutting and arranging coloured shapes creates vibrant mosaic pictures.", exampleLittle: "Tear bright paper scraps into a rainbow", exampleYoung: "Assemble a fruit bowl mosaic", exampleFuture: "Plan mixed-media editorial collages", practiceTask: "Arrange paper shapes before gluing.", exercisePrompt: "What art form glues cut paper shapes together to make a picture?", expectedAnswer: "collage" },
    { strandIndex: 0, topic: "Printmaking & Stamps", concept: "Stamping carved sponges or leaves repeats crisp images cleanly.", exampleLittle: "Press a painted leaf onto paper", exampleYoung: "Create a repeating foam-stamp poster", exampleFuture: "Carve relief prints with registration", practiceTask: "Test a finger-print or leaf print pattern.", exercisePrompt: "Does stamping let you repeat the same image: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 0, topic: "Balance & Composition", concept: "Artists arrange shapes so a picture feels balanced and guides the viewer's eye.", exampleLittle: "Place your main subject clearly on the page", exampleYoung: "Compare symmetrical and asymmetrical balance", exampleFuture: "Apply the rule of thirds in photography and painting", practiceTask: "Sketch a balanced scene with one focal point.", exercisePrompt: "Which rule places focal points along grid lines: thirds or tenths?", expectedAnswer: "thirds" },
    // Strand 1: Design and Making (11)
    { strandIndex: 1, topic: "Sketching Ideas First", concept: "Thumbnails let designers try multiple ideas quickly before building.", exampleLittle: "Sketch two ideas for a toy boat", exampleYoung: "Label parts and materials on a design plan", exampleFuture: "Create orthographic front and side views", practiceTask: "Draw two quick sketches of a pencil holder.", exercisePrompt: "Why do designers sketch first before cutting materials?", expectedAnswer: "plan" },
    { strandIndex: 1, topic: "Paper Folding & Origami", concept: "Creasing paper carefully turns flat sheets into 3D boats, frogs, and boxes.", exampleLittle: "Fold a paper fan back and forth", exampleYoung: "Fold a sturdy paper drinking cup or boat", exampleFuture: "Engineer pop-up mechanisms and modular origami", practiceTask: "Fold a crisp paper airplane.", exercisePrompt: "What is the Japanese art of paper folding called?", expectedAnswer: "origami" },
    { strandIndex: 1, topic: "Recycled Craft Construction", concept: "Cardboard boxes, bottle caps, and tubes become useful models.", exampleLittle: "Build a toy trotro from a small box", exampleYoung: "Construct a model bridge from rolled paper tubes", exampleFuture: "Design upcycled functional classroom organizers", practiceTask: "Name one recyclable material great for building models.", exercisePrompt: "Can empty cardboard boxes be reused in craft models: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 1, topic: "Clay & Pottery Shaping", concept: "Rolling coils and pinching clay forms bowls and animal sculptures.", exampleLittle: "Roll a clay snake and pinch a small pot", exampleYoung: "Join clay pieces with score-and-slip", exampleFuture: "Explore traditional Ghanaian pottery forms", practiceTask: "Shape a small pinch bowl with smooth walls.", exercisePrompt: "What natural earthy material is shaped into pots and baked?", expectedAnswer: "clay" },
    { strandIndex: 1, topic: "Weaving Paper & Yarn", concept: "Weaving passes threads over and under across a loom to make strong fabric.", exampleLittle: "Weave paper strips over, under, over, under", exampleYoung: "Build a cardboard loom for yarn weaving", exampleFuture: "Experiment with twill and Kente-inspired weaves", practiceTask: "Say the weaving pattern: over and ___.", exercisePrompt: "When weaving, strips pass over and ___ each other.", expectedAnswer: "under" },
    { strandIndex: 1, topic: "Poster & Graphic Design", concept: "Clear bold titles, high contrast, and simple icons make posters easy to read.", exampleLittle: "Make a neat 'Wash Your Hands' sign", exampleYoung: "Design a school reading-day flyer", exampleFuture: "Balance typography hierarchy and whitespace", practiceTask: "Pick two high-contrast colours for a poster.", exercisePrompt: "Should poster titles be small and faint or bold and clear?", expectedAnswer: "bold and clear" },
    { strandIndex: 1, topic: "Mask & Puppet Making", concept: "Masks and puppets bring characters to life for classroom plays.", exampleLittle: "Decorate a paper-plate animal mask", exampleYoung: "Build a sock or stick puppet with moving mouth", exampleFuture: "Design jointed shadow puppets for storytelling", practiceTask: "Design a smiling lion puppet face.", exercisePrompt: "What do actors wear over their faces in mask theatre?", expectedAnswer: "mask" },
    { strandIndex: 1, topic: "Beadwork & Jewellery Craft", concept: "Sorting beads by colour, size, and rhythm creates wearable patterns.", exampleLittle: "String beads in a 2-colour pattern", exampleYoung: "Design a recycled-paper bead bracelet", exampleFuture: "Explore traditional Ghanaian glass bead heritage", practiceTask: "Plan a 6-bead repeating pattern.", exercisePrompt: "What skill helps bead patterns stay neat: counting or guessing?", expectedAnswer: "counting" },
    { strandIndex: 1, topic: "User-Centered Prototyping", concept: "Designers ask who will use an object and test how comfortably it works.", exampleLittle: "Test if your paper bookmark fits a book", exampleYoung: "Interview a classmate to improve a desk tidy", exampleFuture: "Run usability tests and iterate prototypes", practiceTask: "Ask a friend one improvement for your craft.", exercisePrompt: "Who should designers ask for feedback on a prototype?", expectedAnswer: "users" },
    { strandIndex: 1, topic: "Safe Tool Handling", concept: "Blunt-tip scissors, tidy mats, and clean brushes keep crafting safe.", exampleLittle: "Pass scissors handle-first", exampleYoung: "Wash paintbrushes gently after use", exampleFuture: "Maintain craft tools and organize shared studios", practiceTask: "Show how to hold scissors safely when walking.", exercisePrompt: "Which end of scissors faces a friend when passing them?", expectedAnswer: "handle" },
    { strandIndex: 1, topic: "Architecture & Structures", concept: "Triangles and arches make bridges and roofs strong without wobbling.", exampleLittle: "Stack blocks wider at the base for stability", exampleYoung: "Test why triangle trusses hold more weight", exampleFuture: "Design sustainable shaded school pavilions", practiceTask: "Build a sturdy tower wider at the bottom.", exercisePrompt: "Which shape makes bridges extra strong: triangle or circle?", expectedAnswer: "triangle" },
    // Strand 2: Drama and Movement (11)
    { strandIndex: 2, topic: "Facial Expressions & Emotion", concept: "Eyebrows, eyes, and smiles communicate feelings without words.", exampleLittle: "Show surprised, happy, and curious faces", exampleYoung: "Freeze in a group tableau showing excitement", exampleFuture: "Shift subtly between conflicting emotions on stage", practiceTask: "Practise a curious explorer expression.", exercisePrompt: "Can actors show feelings without speaking words: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 2, topic: "Mime & Invisible Objects", concept: "Mime uses clear gestures to make invisible objects look real.", exampleLittle: "Pretend to peel and eat a sweet mango", exampleYoung: "Mime carrying a heavy water bucket smoothly", exampleFuture: "Perform a silent 1-minute story sequence", practiceTask: "Mime bouncing an invisible ball.", exercisePrompt: "What drama skill acts silently using only movement?", expectedAnswer: "mime" },
    { strandIndex: 2, topic: "Role-Play & Community Helpers", concept: "Stepping into another role builds empathy and communication.", exampleLittle: "Act as a friendly market trader or nurse", exampleYoung: "Improvise a helpful neighbour scene", exampleFuture: "Perform historical and civic debate role-plays", practiceTask: "Act out welcoming a new student kindly.", exercisePrompt: "What does role-play help us understand better about others?", expectedAnswer: "feelings" },
    { strandIndex: 2, topic: "Voice Projection & Articulation", concept: "Clear diction and belly breathing carry your voice to the back row.", exampleLittle: "Say a greeting clearly without shouting", exampleYoung: "Practise tongue twisters for crisp consonants", exampleFuture: "Vary pitch, pace, and dramatic pauses", practiceTask: "Speak your name clearly across the room.", exercisePrompt: "What helps a stage voice stay clear without straining?", expectedAnswer: "breathing" },
    { strandIndex: 2, topic: "Creative Dance & Space", concept: "Dancers move at high, medium, and low levels with energy and control.", exampleLittle: "Sway like palm trees in gentle wind", exampleYoung: "Link 3 contrasting levels into a dance phrase", exampleFuture: "Choreograph rhythmic group formations", practiceTask: "Move smoothly from low crouch to tall stretch.", exercisePrompt: "Name one movement level besides high and low.", expectedAnswer: "medium" },
    { strandIndex: 2, topic: "Cultural Dance Rhythms", concept: "Traditional Ghanaian dances celebrate harvest, welcome, and storytelling.", exampleLittle: "Step lightly in time with a steady drum", exampleYoung: "Copy an 8-beat celebratory sequence", exampleFuture: "Explore regional dance stories and etiquette", practiceTask: "Keep steady footsteps to 4 slow claps.", exercisePrompt: "What instrument often guides traditional dance steps?", expectedAnswer: "drum" },
    { strandIndex: 2, topic: "Tableau & Freeze Frames", concept: "A frozen group pose tells an instant story snapshot.", exampleLittle: "Freeze like statues planting a garden", exampleYoung: "Create beginning, middle, end freeze frames", exampleFuture: "Use blocking and eye-lines to focus audience attention", practiceTask: "Hold a joyful 'goal scored' freeze for 5 seconds.", exercisePrompt: "What is a silent frozen stage picture called?", expectedAnswer: "tableau" },
    { strandIndex: 2, topic: "Improvisation & Yes-And", concept: "Accepting a partner's idea ('Yes, and...') keeps improvised scenes flowing.", exampleLittle: "Respond kindly when a friend starts a pretend shop", exampleYoung: "Build a 30-second skit from one prop", exampleFuture: "Sustain ensemble improvisation with clear conflict", practiceTask: "Add one helpful idea to a friend's pretend trip.", exercisePrompt: "What two-word rule keeps improvisation moving forward?", expectedAnswer: "yes and" },
    { strandIndex: 2, topic: "Stage Directions & Blocking", concept: "Actors use stage left, stage right, upstage, and downstage to move smoothly.", exampleLittle: "Face the audience so everyone sees your smile", exampleYoung: "Block entrances and exits cleanly", exampleFuture: "Direct a multi-character classroom scene", practiceTask: "Turn toward the audience when speaking lines.", exercisePrompt: "Should actors face toward or away from the audience when speaking?", expectedAnswer: "toward" },
    { strandIndex: 2, topic: "Props & Costume Choices", concept: "A single hat, scarf, or basket quickly signals a character's role.", exampleLittle: "Pick one safe prop for an explorer", exampleYoung: "Create a minimalist costume from paper and cloth", exampleFuture: "Design cohesive props and lighting cues", practiceTask: "Choose one simple prop for a teacher character.", exercisePrompt: "What do we call objects held by actors on stage?", expectedAnswer: "props" },
    { strandIndex: 2, topic: "Ananse Storytelling Theatre", concept: "Folktales blend narration, chorus responses, and playful animal roles.", exampleLittle: "Join the story call-and-response greeting", exampleYoung: "Perform a short moral folktale in groups", exampleFuture: "Adapt oral folktales into scripted plays", practiceTask: "Act out clever Spider weaving a web.", exercisePrompt: "Who is the famous clever spider in Ghanaian folktales?", expectedAnswer: "ananse" },
    // Strand 3: Creative Expression (10)
    { strandIndex: 3, topic: "Art from Nature", concept: "Leaves, pebbles, shells, and sunsets inspire colour and pattern.", exampleLittle: "Draw a bright flower observed outdoors", exampleYoung: "Sketch natural symmetry in petals and shells", exampleFuture: "Create botanical studies with labelled details", practiceTask: "Observe one natural object and sketch its outline.", exercisePrompt: "Where can artists look outdoors for pattern ideas?", expectedAnswer: "nature" },
    { strandIndex: 3, topic: "Mood & Colour Feelings", concept: "Warm yellows feel sunny and energetic; cool blues feel calm and peaceful.", exampleLittle: "Pick a happy sunny colour for joy", exampleYoung: "Paint the same tree in morning vs evening mood", exampleFuture: "Use colour psychology intentionally in illustration", practiceTask: "Name one warm colour and one cool colour.", exercisePrompt: "Is blue usually considered a warm or cool colour?", expectedAnswer: "cool" },
    { strandIndex: 3, topic: "Illustration for Stories", concept: "Illustrations add details and emotion that match written words.", exampleLittle: "Draw a picture matching your favourite sentence", exampleYoung: "Design a 3-panel comic strip", exampleFuture: "Storyboard sequential art with varied camera angles", practiceTask: "Illustrate 'A sunny boat sailed across blue water.'", exercisePrompt: "What do we call pictures created to accompany a book?", expectedAnswer: "illustrations" },
    { strandIndex: 3, topic: "Observational Still Life", concept: "Looking closely at bowls, fruit, and cups teaches true proportion.", exampleLittle: "Draw an apple sitting beside a cup", exampleYoung: "Show overlapping objects in front and behind", exampleFuture: "Render glass reflections and fabric folds", practiceTask: "Notice which object sits in front.", exercisePrompt: "What kind of artwork shows arranged everyday objects like fruit and bowls?", expectedAnswer: "still life" },
    { strandIndex: 3, topic: "Imaginary Worlds & Creatures", concept: "Combining real animal traits invents wonderful storybook creatures.", exampleLittle: "Draw a friendly flying turtle", exampleYoung: "Invent a creature adapted to live on Saturn", exampleFuture: "Build a cohesive concept-art world sheet", practiceTask: "Combine two real animals into a funny drawing.", exercisePrompt: "Does imaginative art let you invent new worlds: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 3, topic: "Calligraphy & Lettering Art", concept: "Playful hand-lettering turns alphabet letters into expressive artwork.", exampleLittle: "Decorate the first letter of your name", exampleYoung: "Draw bubble and block alphabet banners", exampleFuture: "Explore brush lettering and poster typography", practiceTask: "Draw your initial in bold bubble style.", exercisePrompt: "What art form decorates written letters stylishly?", expectedAnswer: "calligraphy" },
    { strandIndex: 3, topic: "Community Murals & Teamwork", concept: "Artists collaborate on shared murals celebrating school and community pride.", exampleLittle: "Add one handprint flower to a class poster", exampleYoung: "Plan sections of a kindness mural together", exampleFuture: "Scale a grid design onto a large mural panel", practiceTask: "Suggest one positive image for a school mural.", exercisePrompt: "What is a large artwork painted together on a wall?", expectedAnswer: "mural" },
    { strandIndex: 3, topic: "Giving Kind Art Feedback", concept: "Good feedback names one thing you admire and one helpful suggestion.", exampleLittle: "'I like your bright sun!'", exampleYoung: "Use Two Stars and a Wish during gallery walks", exampleFuture: "Critique composition, craft, and concept constructively", practiceTask: "Practise one kind compliment for a classmate's art.", exercisePrompt: "In Two Stars and a Wish, how many positives do you share first?", expectedAnswer: "2" },
    { strandIndex: 3, topic: "Art Exhibitions & Curation", concept: "Mounting artwork neatly with title cards helps viewers appreciate it.", exampleLittle: "Write your name and title under your drawing", exampleYoung: "Organise drawings by theme for a class gallery", exampleFuture: "Write an artist statement explaining your choices", practiceTask: "Give your latest drawing a 3-word title.", exercisePrompt: "What card beside gallery art tells its title and artist?", expectedAnswer: "label" },
    { strandIndex: 3, topic: "Celebrating Local Artists", concept: "Exploring Ghanaian painters, weavers, and sculptors inspires new ideas.", exampleLittle: "Notice patterns on local pottery", exampleYoung: "Compare clay, wood, and textile art traditions", exampleFuture: "Analyze contemporary African visual artists", practiceTask: "Name one traditional craft made in Ghana.", exercisePrompt: "Is weaving Kente cloth a Ghanaian creative tradition: yes or no?", expectedAnswer: "yes" },
  ],
  "music-rhythm": [
    // Strand 0: Rhythm and Beat (11)
    { strandIndex: 0, topic: "Steady Beat Pulse", concept: "A steady beat ticks evenly underneath music like a heartbeat.", exampleLittle: "March in place to a steady 1-2-3-4", exampleYoung: "Keep the pulse while others clap rhythms", exampleFuture: "Conduct 2/4, 3/4, and 4/4 time signatures", practiceTask: "Tap your knees 8 times at an even speed.", exercisePrompt: "What stays steady underneath music like a ticking clock?", expectedAnswer: "beat" },
    { strandIndex: 0, topic: "Beat vs Rhythm", concept: "Beat stays even; rhythm matches the long and short syllables of words.", exampleLittle: "Clap the syllables of 'Ap-ple' vs steady beat", exampleYoung: "Notate rhythm patterns with ta and ti-ti", exampleFuture: "Layer syncopated rhythms over a steady pulse", practiceTask: "Clap 'Wa-ter-mel-on' cleanly.", exercisePrompt: "Which matches word syllables: steady beat or rhythm?", expectedAnswer: "rhythm" },
    { strandIndex: 0, topic: "Fast & Slow Tempo", concept: "Tempo describes how fast or slow the musical beat moves.", exampleLittle: "Walk slow like a turtle, brisk like a rabbit", exampleYoung: "Use Italian terms: Largo, Andante, Allegro", exampleFuture: "Shift smoothly between accelerando and ritardando", practiceTask: "Clap a slow beat, then double its speed.", exercisePrompt: "What musical word means the speed of the beat?", expectedAnswer: "tempo" },
    { strandIndex: 0, topic: "Rests & Musical Silence", concept: "A rest is a planned silent beat inside a rhythm pattern.", exampleLittle: "Clap, clap, shh (rest), clap", exampleYoung: "Read quarter rests and half rests in 4/4 bars", exampleFuture: "Perform syncopated rests accurately", practiceTask: "Perform clap, pause, clap, pause.", exercisePrompt: "What is a silent beat in music called?", expectedAnswer: "rest" },
    { strandIndex: 0, topic: "Echo Clapping Patterns", concept: "Listening carefully lets you echo back a 4-beat rhythm accurately.", exampleLittle: "Echo clap-clap-tap-tap", exampleYoung: "Echo 8-beat call-and-response patterns", exampleFuture: "Improvise rhythmic answers to 4-bar calls", practiceTask: "Ask a partner to clap 4 beats for you to echo.", exercisePrompt: "How many beats are in a standard 4/4 bar?", expectedAnswer: "4" },
    { strandIndex: 0, topic: "Body Percussion", concept: "Claps, snaps, pats, and stomps turn your body into a rhythm band.", exampleLittle: "Stomp, stomp, clap!", exampleYoung: "Perform a 4-part body percussion ostinato", exampleFuture: "Arrange multi-layered polyrhythmic body grooves", practiceTask: "Repeat pat-pat-clap four times.", exercisePrompt: "Can you make rhythm using claps and stomps without instruments?", expectedAnswer: "yes" },
    { strandIndex: 0, topic: "Ostinato Repeating Grooves", concept: "An ostinato is a short rhythm or melody pattern that repeats continuously.", exampleLittle: "Keep tapping 'ta ti-ti ta' under a song", exampleYoung: "Layer two contrasting ostinatos together", exampleFuture: "Compose bell and drum ostinato ensembles", practiceTask: "Repeat one 4-beat pattern smoothly 6 times.", exercisePrompt: "What do we call a short musical pattern that repeats?", expectedAnswer: "ostinato" },
    { strandIndex: 0, topic: "Note Values: Quarter & Eighth", concept: "Quarter notes get 1 beat; two eighth notes share 1 beat.", exampleLittle: "Say 'ta' for 1 beat, 'ti-ti' for quick pairs", exampleYoung: "Combine half, quarter, and eighth notes into bars", exampleFuture: "Read sixteenth-note and dotted rhythms", practiceTask: "Clap ta, ta, ti-ti, ta.", exercisePrompt: "How many beats does a quarter note ('ta') usually get in 4/4?", expectedAnswer: "1" },
    { strandIndex: 0, topic: "West African Polyrhythms", concept: "Ghanaian drum ensembles weave two or three interlocking rhythms together.", exampleLittle: "Tap a simple bell pattern while a friend taps a drum", exampleYoung: "Keep a 12/8 bell timeline steady", exampleFuture: "Analyze interlocking Agbadza or Kpanlogo grooves", practiceTask: "Try tapping 1-2-3 while someone taps 1-2.", exercisePrompt: "Playing two different rhythms together creates ___.", expectedAnswer: "polyrhythm" },
    { strandIndex: 0, topic: "Meter: Grouping in 2s, 3s & 4s", concept: "Strong and weak beats group music into marches (2s), waltzes (3s), or 4s.", exampleLittle: "Count STRONG-weak-weak for a sway in 3s", exampleYoung: "Spot 3/4 vs 4/4 songs by listening", exampleFuture: "Read compound meters like 6/8", practiceTask: "Sway side to side counting 1-2-3.", exercisePrompt: "Which meter groups beats in 3s: 3/4 or 4/4?", expectedAnswer: "3/4" },
    { strandIndex: 0, topic: "Accents & Strong Beats", concept: "An accent gives one beat extra energy to make the groove bounce.", exampleLittle: "Clap LOUD-soft-soft-soft", exampleYoung: "Move accents onto beat 2 and beat 4", exampleFuture: "Perform syncopated off-beat accents", practiceTask: "Accent beat 1 in a 4-beat clap.", exercisePrompt: "What gives a single beat extra loudness or emphasis?", expectedAnswer: "accent" },
    // Strand 1: Singing and Listening (11)
    { strandIndex: 1, topic: "High & Low Pitch", concept: "Pitch tells how high (like a bird) or low (like a big drum) a sound is.", exampleLittle: "Reach high for squeaks, crouch low for rumbles", exampleYoung: "Tell whether a melody steps up or down", exampleFuture: "Sight-sing intervals across a major scale", practiceTask: "Hum a low note, then slide up to a high note.", exercisePrompt: "What musical word describes how high or low a note sounds?", expectedAnswer: "pitch" },
    { strandIndex: 1, topic: "Loud & Soft Dynamics", concept: "Dynamics add feeling: forte (loud) and piano (soft).", exampleLittle: "Sing a lullaby softly and a march boldly", exampleYoung: "Follow crescendo (<) from soft to loud", exampleFuture: "Shape expressive dynamic arcs across phrases", practiceTask: "Clap very softly, then gradually louder.", exercisePrompt: "What Italian word means soft in music: piano or forte?", expectedAnswer: "piano" },
    { strandIndex: 1, topic: "Singing Solfege Do-Re-Mi", concept: "Solfege syllables (Do, Re, Mi, Fa, So, La, Ti, Do) map pitches cleanly.", exampleLittle: "Sing So-Mi playground calls", exampleYoung: "Sing pentatonic Do-Re-Mi-So-La patterns", exampleFuture: "Sing major and minor scales with hand signs", practiceTask: "Sing Do-Re-Mi going up and down.", exercisePrompt: "Which syllable comes right after Do in solfege?", expectedAnswer: "re" },
    { strandIndex: 1, topic: "Healthy Singing Posture & Breath", concept: "Tall relaxed posture and calm belly breaths help voices stay steady.", exampleLittle: "Stand tall like a tree before singing", exampleYoung: "Breathe silently between musical phrases", exampleFuture: "Support sustained tones with diaphragmatic control", practiceTask: "Take a slow 3-second breath before humming.", exercisePrompt: "Should singing posture be slumped or tall and relaxed?", expectedAnswer: "tall" },
    { strandIndex: 1, topic: "Call and Response Songs", concept: "A leader sings a call phrase and the group answers together.", exampleLittle: "Echo a cheerful morning greeting song", exampleYoung: "Lead a 2-bar call for your classmates", exampleFuture: "Arrange traditional call-and-response harmonies", practiceTask: "Sing a short greeting call for someone to answer.", exercisePrompt: "In call-and-response, who answers the song leader?", expectedAnswer: "chorus" },
    { strandIndex: 1, topic: "Musical Form: AB & ABA", concept: "Form organises sections of music using letters like A (verse) and B (chorus).", exampleLittle: "Wave on section A, clap on section B", exampleYoung: "Map ABA sandwich form in a folk song", exampleFuture: "Analyze rondo (ABACA) and theme-and-variations", practiceTask: "Sing one verse (A), a chorus (B), and verse (A).", exercisePrompt: "In ABA form, which section returns at the end?", expectedAnswer: "A" },
    { strandIndex: 1, topic: "Listening for Mood & Story", concept: "Tempo, pitch, and instruments paint joyful, calm, or exciting moods.", exampleLittle: "Draw how a gentle flute song makes you feel", exampleYoung: "Compare music for celebration vs quiet study", exampleFuture: "Analyze film-score techniques", practiceTask: "Describe whether fast bright notes feel excited or sleepy.", exercisePrompt: "Do slow gentle lullabies usually sound calm or frantic?", expectedAnswer: "calm" },
    { strandIndex: 1, topic: "Rounds & Singing in Harmony", concept: "In a round, groups start the same melody at different times to weave harmony.", exampleLittle: "Sing 'Row, Row, Row Your Boat' together first", exampleYoung: "Hold your part in a 2-group round", exampleFuture: "Sing two-part vocal harmonies in thirds", practiceTask: "Sing a simple folk melody steadily without speeding up.", exercisePrompt: "When two groups start the same song at different times, it is a ___.", expectedAnswer: "round" },
    { strandIndex: 1, topic: "Ghanaian Folk & Welcome Songs", concept: "Folk songs pass history, games, and community joy across generations.", exampleLittle: "Clap along to a children's play song", exampleYoung: "Learn the story behind a Ghanaian folk tune", exampleFuture: "Compare Highlife and folk song structures", practiceTask: "Ask an adult to share a childhood song.", exercisePrompt: "Do folk songs help share culture across generations: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 1, topic: "Phrasing & Musical Sentences", concept: "Just like spoken sentences, melodies rise, rest, and resolve in phrases.", exampleLittle: "Notice where a song pauses for breath", exampleYoung: "Mark 4-bar phrases over lyrics", exampleFuture: "Shape antecedent and consequent phrases", practiceTask: "Humming a 4-beat phrase and pausing smoothly.", exercisePrompt: "Like a sentence in reading, a musical thought is called a ___.", expectedAnswer: "phrase" },
    { strandIndex: 1, topic: "Unison vs Solo Singing", concept: "Solo is one voice singing alone; unison is everyone singing the same tune together.", exampleLittle: "Hear one friend sing, then join all together", exampleYoung: "Alternate solo verses with unison chorus", exampleFuture: "Balance vocal blend across a choir", practiceTask: "Say whether 10 singers on one tune is solo or unison.", exercisePrompt: "What word means everyone singing the same melody together?", expectedAnswer: "unison" },
    // Strand 2: Instruments and Sound (11)
    { strandIndex: 2, topic: "Timbre & Tone Colour", concept: "Timbre is the unique sound quality that tells a flute apart from a drum.", exampleLittle: "Close eyes and guess bell vs wooden stick", exampleYoung: "Describe sounds as bright, warm, woody, or metallic", exampleFuture: "Compare harmonic overtones across instrument families", practiceTask: "Tap wood then metal and hear the difference.", exercisePrompt: "What musical word describes an instrument's unique sound quality?", expectedAnswer: "timbre" },
    { strandIndex: 2, topic: "Percussion Family", concept: "Percussion instruments make sound when struck, shaken, or scraped.", exampleLittle: "Shake a maraca or tap a wooden block", exampleYoung: "Distinguish pitched (xylophone) vs unpitched drums", exampleFuture: "Score multi-percussion ensemble parts", practiceTask: "Name two percussion instruments.", exercisePrompt: "How do you play percussion instruments like drums: blow or strike?", expectedAnswer: "strike" },
    { strandIndex: 2, topic: "Ghanaian Traditional Instruments", concept: "Talking drums (atumpan), dawuro bells, and shekere shakers lead ensembles.", exampleLittle: "Hear how a shaker and bell keep time", exampleYoung: "Explain how pitch changes on a squeezed talking drum", exampleFuture: "Study West African gyil xylophone and kora traditions", practiceTask: "Describe how a shekere makes sound.", exercisePrompt: "Which Ghanaian instrument is also known as an iron bell: dawuro or piano?", expectedAnswer: "dawuro" },
    { strandIndex: 2, topic: "String Family", concept: "Strings vibrate when plucked or bowed; shorter tighter strings sound higher.", exampleLittle: "Pluck a stretched rubber band gently", exampleYoung: "Compare violin, guitar, and cello pitch ranges", exampleFuture: "Explain string length, tension, and resonance", practiceTask: "Hear how tightening a rubber band raises pitch.", exercisePrompt: "Do shorter strings usually sound higher or lower than long strings?", expectedAnswer: "higher" },
    { strandIndex: 2, topic: "Wind & Brass Instruments", concept: "Blowing air makes reeds or lips vibrate inside flutes and trumpets.", exampleLittle: "Blow gently across the top of an empty bottle", exampleYoung: "Compare woodwinds (flute) and brass (trumpet)", exampleFuture: "Explain air-column length and harmonics", practiceTask: "Notice how longer tubes make lower pitches.", exercisePrompt: "What makes wind instruments produce sound: blowing air or shaking?", expectedAnswer: "blowing air" },
    { strandIndex: 2, topic: "Keyboard & Pitched Percussion", concept: "Piano keys and xylophone bars climb from low notes on the left to high on the right.", exampleLittle: "Play 3 steps climbing upward on a xylophone", exampleYoung: "Find C-D-E-F-G on a keyboard diagram", exampleFuture: "Build major and minor triads on keyboards", practiceTask: "Point left for low notes and right for high notes.", exercisePrompt: "On a standard piano, are lower notes on the left or right?", expectedAnswer: "left" },
    { strandIndex: 2, topic: "DIY Recycled Instruments", concept: "Dried beans in a bottle make a shaker; rubber bands on a box make a harp.", exampleLittle: "Build a safe pebble-bottle shaker", exampleYoung: "Tune 3 water-glass xylophone pitches", exampleFuture: "Design an acoustic recycled-band showcase", practiceTask: "Test two safe household items to hear their timbre.", exercisePrompt: "What goes inside a shaker bottle to make sound when shaken?", expectedAnswer: "beads" },
    { strandIndex: 2, topic: "Electronic & Digital Sound", concept: "Synthesizers and computers turn numbers and waveforms into sound.", exampleLittle: "Tap a safe digital keyboard sound", exampleYoung: "Sequence a 4-beat drum loop on screen", exampleFuture: "Program pitch and rhythm loops with code", practiceTask: "Compare an acoustic drum with a digital drum pad.", exercisePrompt: "Can computers and code generate musical notes: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 2, topic: "Instrument Care & Respect", concept: "Gentle hands, dry storage, and proper cases keep instruments sounding true.", exampleLittle: "Put rhythm sticks neatly back in their basket", exampleYoung: "Wipe brass and wooden instruments after playing", exampleFuture: "Inspect tuning and drumhead tension carefully", practiceTask: "State one way to keep a drumhead safe.", exercisePrompt: "Should instruments be stored dry and tidy or left in rain?", expectedAnswer: "dry" },
    { strandIndex: 2, topic: "Listening to Orchestra & Bands", concept: "Conductors cue strings, winds, brass, and percussion to play together.", exampleLittle: "Raise hands to signal start and stop", exampleYoung: "Identify Highlife brass and guitar layers", exampleFuture: "Analyze ensemble balance and arrangement", practiceTask: "Practise a clear 2-hand 'stop' cutoff sign.", exercisePrompt: "Who guides an orchestra to start, speed up, and stop together?", expectedAnswer: "conductor" },
    { strandIndex: 2, topic: "Sound Waves & Volume Safety", concept: "Safe moderate volume protects our ears so we can enjoy music for life.", exampleLittle: "Keep headphones gentle, never blasting", exampleYoung: "Understand decibels and ear hair-cell care", exampleFuture: "Explain sound wave amplitude and hearing protection", practiceTask: "Check that your speaker volume is comfortable.", exercisePrompt: "Why should headphone volume stay moderate: to protect your ___?", expectedAnswer: "ears" },
    // Strand 3: Music Making (10)
    { strandIndex: 3, topic: "Improvising Short Answers", concept: "Improvisation creates fresh rhythms or melodies right in the moment.", exampleLittle: "Make up a 4-beat clap answer", exampleYoung: "Improvise on pentatonic notes Do-Re-Mi-So-La", exampleFuture: "Improvise melodic solos over chord progressions", practiceTask: "Tap any 4-beat rhythm you just invented.", exercisePrompt: "What do we call creating music spontaneously on the spot?", expectedAnswer: "improvisation" },
    { strandIndex: 3, topic: "Graphic Score Notation", concept: "Shapes, dots, and squiggles can represent high, low, short, and long sounds.", exampleLittle: "Draw big dots for loud claps, tiny dots for soft", exampleYoung: "Follow a 4-line graphic score as a group", exampleFuture: "Combine graphic and standard staff notation", practiceTask: "Draw 4 dots showing soft-soft-loud-soft.", exercisePrompt: "In a graphic score, what might a large dot represent: loud or silent?", expectedAnswer: "loud" },
    { strandIndex: 3, topic: "Reading Staff Notes", concept: "Music staffs have 5 lines and 4 spaces to show exact pitches.", exampleLittle: "Point to lines vs spaces", exampleYoung: "Read Treble Clef lines E-G-B-D-F and spaces F-A-C-E", exampleFuture: "Read treble and bass clefs fluently", practiceTask: "Spell the word formed by Treble Clef spaces F-A-C-E.", exercisePrompt: "How many horizontal lines are on a standard music staff?", expectedAnswer: "5" },
    { strandIndex: 3, topic: "Composing a 4-Beat Rhythm", concept: "Combining quarter notes, eighth notes, and rests creates a catchy bar.", exampleLittle: "Build ta, ti-ti, ta, rest", exampleYoung: "Write four bars in 4/4 time", exampleFuture: "Compose multi-instrument rhythmic scores", practiceTask: "Write a 4-beat pattern using ta and ti-ti.", exercisePrompt: "How many quarter-note beats fit inside one 4/4 bar?", expectedAnswer: "4" },
    { strandIndex: 3, topic: "Composing Simple Melodies", concept: "Good melodies move mostly by steps with a few exciting leaps and end home on Do.", exampleLittle: "Sing a 4-note tune for 'Hello sun'", exampleYoung: "Write an 8-beat pentatonic melody ending on Do", exampleFuture: "Harmonize a melody with I, IV, and V chords", practiceTask: "Hum a 4-note tune that feels finished at the end.", exercisePrompt: "Which solfege note usually gives a finished 'home' feeling at the end?", expectedAnswer: "do" },
    { strandIndex: 3, topic: "Setting Words to Music", concept: "Matching syllable accents to musical beats helps lyrics sing naturally.", exampleLittle: "Sing your favourite food name to a tune", exampleYoung: "Write a 2-line classroom cheer with steady beat", exampleFuture: "Compose original chorus hooks and verses", practiceTask: "Chant 'Man-go, sweet and gold' to 4 beats.", exercisePrompt: "What do we call the written words of a song?", expectedAnswer: "lyrics" },
    { strandIndex: 3, topic: "Music & Code Loops", concept: "Repeats in music work just like programming loops in code.", exampleLittle: "Use a repeat sign to play a pattern twice", exampleYoung: "Write a sequence: [clap, snap] × 4", exampleFuture: "Code multi-track rhythmic algorithms", practiceTask: "Read: Repeat [ta, ti-ti] 2 times.", exercisePrompt: "In music and coding, what tells a pattern to repeat?", expectedAnswer: "loop" },
    { strandIndex: 3, topic: "Soundtracking a Story", concept: "Sound effects and music cues heighten suspense, joy, and surprise in stories.", exampleLittle: "Shake fingers for rain during a weather story", exampleYoung: "Add 4 instrument cues to a folktale", exampleFuture: "Score timing and mood for short animations", practiceTask: "Pick a sound effect for footsteps in leaves.", exercisePrompt: "What adds sound atmosphere to plays and stories?", expectedAnswer: "sound effects" },
    { strandIndex: 3, topic: "Rehearsing Together", concept: "Listening to teammates, watching cues, and fixing tricky bars builds teamwork.", exampleLittle: "Count '1, 2, ready, go' together", exampleYoung: "Practise a tough 2-bar transition slowly first", exampleFuture: "Lead peer rehearsals with constructive feedback", practiceTask: "Count 4 steady beats before starting a clap.", exercisePrompt: "Should a tricky music bar be practised faster or slower first?", expectedAnswer: "slower" },
    { strandIndex: 3, topic: "Sharing & Performing Proudly", concept: "Performing shares joy with family and builds confidence.", exampleLittle: "Smile and bow kindly after sharing a song", exampleYoung: "Introduce your composition's title before playing", exampleFuture: "Reflect on performance recordings to grow", practiceTask: "Practise bowing after singing one verse.", exercisePrompt: "What polite gesture do performers often make at the end?", expectedAnswer: "bow" },
  ],
  "social-studies": [
    // Strand 0: Community and Citizenship (11)
    { strandIndex: 0, topic: "My Family & Home", concept: "Families care for one another, share chores, and teach values.", exampleLittle: "Name ways you help at home", exampleYoung: "Draw a family tree across three generations", exampleFuture: "Analyze changing family roles in modern communities", practiceTask: "Name one helpful chore you can do safely.", exercisePrompt: "Who works together to care and support each other at home?", expectedAnswer: "family" },
    { strandIndex: 0, topic: "Helpers in Our Community", concept: "Teachers, nurses, farmers, drivers, and traders keep towns thriving.", exampleLittle: "Match nurse to clinic and farmer to crops", exampleYoung: "Interview or describe a community helper's tools", exampleFuture: "Evaluate essential public services in districts", practiceTask: "Name two helpers in your neighbourhood.", exercisePrompt: "Who helps care for sick people at a clinic?", expectedAnswer: "nurse" },
    { strandIndex: 0, topic: "Rules, Fairness & Safety", concept: "Fair rules keep playgrounds, classrooms, and roads safe for everyone.", exampleLittle: "Wait turns on the playground slide", exampleYoung: "Write 3 fair classroom agreements", exampleFuture: "Understand constitutional rights and civic duties", practiceTask: "Explain why taking turns makes games fairer.", exercisePrompt: "What helps keep classrooms safe and fair for everyone?", expectedAnswer: "rules" },
    { strandIndex: 0, topic: "Kindness, Respect & Inclusion", concept: "Treating every person with dignity builds welcoming schools.", exampleLittle: "Invite a classmate to join your game", exampleYoung: "Practise conflict resolution using 'I feel' statements", exampleFuture: "Examine anti-bullying and human dignity principles", practiceTask: "Say one welcoming phrase to a new friend.", exercisePrompt: "How should we treat every classmate: respectfully or unkindly?", expectedAnswer: "respectfully" },
    { strandIndex: 0, topic: "Rights & Responsibilities of Children", concept: "Every child has rights to safety, learning, and care alongside daily responsibilities.", exampleLittle: "Care for your schoolbooks nicely", exampleYoung: "Match rights (education) with responsibilities (studying)", exampleFuture: "Explore UN & Ghana Children's Act protections", practiceTask: "Name one responsibility you have at school.", exercisePrompt: "Does every child have the right to learn safely: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 0, topic: "Teamwork & Shared Decisions", concept: "Voting, listening, and compromise help groups decide fairly.", exampleLittle: "Raise hands to pick a story to read", exampleYoung: "Compare majority vote with consensus", exampleFuture: "Analyze democratic participation and leadership accountability", practiceTask: "Think of a fair way two friends can pick a game.", exercisePrompt: "What fair method lets a group choose by counting hands?", expectedAnswer: "voting" },
    { strandIndex: 0, topic: "Road & Neighbourhood Safety", concept: "Crossing with a trusted adult and watching traffic signals keeps you safe.", exampleLittle: "Stop, look left and right, hold an adult's hand", exampleYoung: "Read key pedestrian road signs", exampleFuture: "Propose safer school-zone crossings", practiceTask: "Say what red means at a traffic light.", exercisePrompt: "What does a red traffic light tell drivers and walkers to do?", expectedAnswer: "stop" },
    { strandIndex: 0, topic: "Honesty & Integrity", concept: "Telling the truth and returning lost items builds lasting trust.", exampleLittle: "Return a pencil you found to its owner", exampleYoung: "Discuss why honesty matters in exams and sports", exampleFuture: "Evaluate civic integrity and anti-corruption values", practiceTask: "Give an example of being honest at school.", exercisePrompt: "What value means telling the truth even when it is hard?", expectedAnswer: "honesty" },
    { strandIndex: 0, topic: "Volunteering & Community Care", concept: "Clean-up days and helping elders strengthen neighbourhoods.", exampleLittle: "Help tidy classroom bookshelves", exampleYoung: "Plan a school compound tree-planting day", exampleFuture: "Design a youth civic service project", practiceTask: "Name one way to help keep your compound clean.", exercisePrompt: "Where should litter always go?", expectedAnswer: "bin" },
    { strandIndex: 0, topic: "Leadership & Service", concept: "True leaders listen carefully and serve their whole group fairly.", exampleLittle: "Line leader helps classmates walk calmly", exampleYoung: "List 3 qualities of a helpful class prefect", exampleFuture: "Compare governance structures in Ghana", practiceTask: "Name one quality of a good leader.", exercisePrompt: "Should a good leader listen to others: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 0, topic: "Peaceful Conflict Resolution", concept: "Calm listening and apologizing sincerely mend broken friendships.", exampleLittle: "Say 'I am sorry' and listen kindly", exampleYoung: "Use peer mediation steps to settle disputes", exampleFuture: "Study diplomacy and peacebuilding in West Africa", practiceTask: "Practise a calm phrase to ask for a turn.", exercisePrompt: "What symbol reminds people of peace: a white dove or a storm?", expectedAnswer: "dove" },
    // Strand 1: Ghanaian History and Culture (11)
    { strandIndex: 1, topic: "Symbols of Ghana", concept: "Ghana's flag colours—red, gold, green, and the Black Star—tell our national story.", exampleLittle: "Spot the Black Star in the middle of the flag", exampleYoung: "Explain what red, gold, green, and the Black Star stand for", exampleFuture: "Analyze the Coat of Arms and national anthem values", practiceTask: "Name the four colours on Ghana's flag.", exercisePrompt: "What shape sits in the centre of Ghana's flag?", expectedAnswer: "star" },
    { strandIndex: 1, topic: "Festivals Across Ghana", concept: "Festivals like Homowo, Odwira, Hogbetsotso, and Damba celebrate harvest and unity.", exampleLittle: "Share a joyful family celebration story", exampleYoung: "Match festivals to regions and traditions", exampleFuture: "Analyze how festivals preserve heritage and tourism", practiceTask: "Name one Ghanaian festival.", exercisePrompt: "Is Homowo a traditional Ghanaian festival: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 1, topic: "Adinkra Symbols & Proverbs", concept: "Adinkra motifs like Sankofa and Gye Nyame share deep community wisdom.", exampleLittle: "Learn Sankofa: learn from the past", exampleYoung: "Connect Nyansapo and Dwennimmen to school life", exampleFuture: "Interpret traditional Akan symbolism in art and governance", practiceTask: "Explain what Sankofa teaches.", exercisePrompt: "Which Adinkra symbol teaches us to learn from the past?", expectedAnswer: "sankofa" },
    { strandIndex: 1, topic: "Languages of Ghana", concept: "Ghana is rich in languages including Twi, Ga, Ewe, Dagbani, Fante, and English.", exampleLittle: "Say 'Good morning' in Twi (Maakye) or Ga (Ojekoo)", exampleYoung: "Compare greetings across four Ghanaian languages", exampleFuture: "Explore multilingualism and oral literature", practiceTask: "Say 'Medaase' (Thank you in Twi).", exercisePrompt: "In Twi, does 'Medaase' mean hello or thank you?", expectedAnswer: "thank you" },
    { strandIndex: 1, topic: "Traditional Foods & Farming", concept: "Crops like cocoa, yam, cassava, plantain, and maize nourish families.", exampleLittle: "Name a healthy Ghanaian meal you enjoy", exampleYoung: "Trace cocoa from farm pod to chocolate", exampleFuture: "Analyze agricultural exports and food security", practiceTask: "Name two crops grown in Ghana.", exercisePrompt: "Which famous crop grown in Ghana is used to make chocolate?", expectedAnswer: "cocoa" },
    { strandIndex: 1, topic: "Kente Weaving Heritage", concept: "Woven Kente cloth blends colourful patterns worn with pride at celebrations.", exampleLittle: "Notice bright stripes on Kente cloth", exampleYoung: "Learn about Bonwire and Agotime weaving centres", exampleFuture: "Study cultural diplomacy and textile craft economies", practiceTask: "Name a colour commonly seen in Kente.", exercisePrompt: "Is Kente woven from bright threads or carved from rock?", expectedAnswer: "threads" },
    { strandIndex: 1, topic: "Regions & Landmarks of Ghana", concept: "Ghana's 16 regions feature coastlines, forests, Lake Volta, and savannahs.", exampleLittle: "Name the capital city Accra", exampleYoung: "Locate Kumasi, Tamale, Takoradi, and Ho on a map", exampleFuture: "Compare regional geography and resources", practiceTask: "Name Ghana's capital city.", exercisePrompt: "What is the capital city of Ghana?", expectedAnswer: "accra" },
    { strandIndex: 1, topic: "Independence & National Heroes", concept: "Ghana gained independence on 6 March 1957 through courage and unity.", exampleLittle: "Celebrate Independence Day with songs and flags", exampleYoung: "Learn key milestones toward 1957", exampleFuture: "Evaluate Pan-Africanism and post-1957 nation building", practiceTask: "State the month Ghana celebrates Independence Day.", exercisePrompt: "In which year did Ghana gain independence?", expectedAnswer: "1957" },
    { strandIndex: 1, topic: "Folktales & Moral Stories", concept: "Stories like Kwaku Ananse teach cleverness, honesty, and humility.", exampleLittle: "Listen to an Ananse story and name its lesson", exampleYoung: "Compare morals in two Ghanaian folktales", exampleFuture: "Analyze oral literature archetypes", practiceTask: "Share one lesson a folktale taught you.", exercisePrompt: "Do folktales usually teach a moral lesson: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 1, topic: "Traditional & Modern Music", concept: "Highlife, drumming, and choral songs connect elders and youth.", exampleLittle: "Clap along to a happy Highlife beat", exampleYoung: "Name instruments heard in Ghanaian music", exampleFuture: "Trace Highlife's global musical influence", practiceTask: "Name one instrument played in traditional music.", exercisePrompt: "Is Highlife a famous style of Ghanaian music: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 1, topic: "Respecting Elders & Heritage", concept: "Greeting elders warmly and listening to their stories preserves wisdom.", exampleLittle: "Greet elders politely each morning", exampleYoung: "Ask an elder what school was like long ago", exampleFuture: "Document local oral history interviews", practiceTask: "Practise a polite morning greeting.", exercisePrompt: "Who preserves family stories from earlier decades: elders or babies?", expectedAnswer: "elders" },
    // Strand 2: Maps and Environment (11)
    { strandIndex: 2, topic: "Map Symbols & Keys", concept: "A map key (legend) explains what symbols stand for real places.", exampleLittle: "Match a tiny tree symbol to a park", exampleYoung: "Draw a school compound map with 5 symbols", exampleFuture: "Interpret topographic contour and scale maps", practiceTask: "Name what a blue wavy line usually shows on a map.", exercisePrompt: "What part of a map explains what each symbol means?", expectedAnswer: "key" },
    { strandIndex: 2, topic: "Compass Directions", concept: "North, South, East, and West help us navigate anywhere on Earth.", exampleLittle: "Point toward the rising Sun (East)", exampleYoung: "Use NE, NW, SE, SW on a treasure map", exampleFuture: "Calculate bearings and map grid references", practiceTask: "Name the direction opposite North.", exercisePrompt: "Which compass direction is opposite North?", expectedAnswer: "south" },
    { strandIndex: 2, topic: "Continents & Oceans", concept: "Earth has 7 continents and 5 oceans; Ghana sits in West Africa.", exampleLittle: "Find Africa on a world globe", exampleYoung: "Name the Atlantic Ocean along Ghana's coast", exampleFuture: "Analyze global trade routes and climate zones", practiceTask: "Name the continent Ghana is on.", exercisePrompt: "On which continent is Ghana located?", expectedAnswer: "africa" },
    { strandIndex: 2, topic: "Rivers, Lakes & Coastlines", concept: "Lake Volta and coastal lagoons provide fish, travel, and clean power.", exampleLittle: "Spot water bodies on a map of Ghana", exampleYoung: "Locate Lake Volta and Akosombo Dam", exampleFuture: "Assess watershed management and coastal erosion", practiceTask: "Name Ghana's largest lake.", exercisePrompt: "Which ocean borders Ghana's southern coast?", expectedAnswer: "atlantic" },
    { strandIndex: 2, topic: "Urban Towns vs Rural Villages", concept: "Cities have busy offices and skyscrapers; villages often focus on farming and quiet life.", exampleLittle: "Compare a farm road and a city street", exampleYoung: "List strengths of both rural and urban communities", exampleFuture: "Analyze urban migration and sustainable cities", practiceTask: "Name one job common in rural areas.", exercisePrompt: "Which community type usually has more farms: urban or rural?", expectedAnswer: "rural" },
    { strandIndex: 2, topic: "Weather, Climate & Homes", concept: "Houses are built with roofs and windows suited to local rain and heat.", exampleLittle: "Notice slanted roofs help rain slide off", exampleYoung: "Compare savannah mud homes and coastal houses", exampleFuture: "Design climate-resilient passive-cooled buildings", practiceTask: "Explain why sloped roofs help during rainy season.", exercisePrompt: "Why do roofs often slant: to shed rain or collect snow?", expectedAnswer: "rain" },
    { strandIndex: 2, topic: "Protecting Forests & Wildlife", concept: "Parks like Kakum and Mole protect elephants, monkeys, and ancient trees.", exampleLittle: "Keep parks clean and never disturb wild animals", exampleYoung: "Explain why Kakum National Park matters", exampleFuture: "Evaluate conservation vs deforestation challenges", practiceTask: "Name one animal protected in Mole National Park.", exercisePrompt: "Does planting trees help protect wildlife habitats: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 2, topic: "Clean Streets & Waste Sorting", concept: "Keeping drains clear and sorting plastics stops neighbourhood flooding.", exampleLittle: "Never drop plastic wrappers in gutters", exampleYoung: "Organise reusable vs compostable waste", exampleFuture: "Propose district waste-to-energy or recycling plans", practiceTask: "Explain why clean drains prevent floods.", exercisePrompt: "What happens when plastic blocks street drains during heavy rain?", expectedAnswer: "flooding" },
    { strandIndex: 2, topic: "Transport Networks", concept: "Roads, railways, rivers, and airports connect people and farm goods.", exampleLittle: "Spot bicycles, trotros, boats, and planes", exampleYoung: "Choose the best transport for near vs far trips", exampleFuture: "Evaluate sustainable public transit systems", practiceTask: "Name one vehicle that travels on water.", exercisePrompt: "What is a shared passenger minibus in Ghana called?", expectedAnswer: "trotro" },
    { strandIndex: 2, topic: "Neighbours & Global Citizens", concept: "Ghana shares borders with Côte d'Ivoire, Burkina Faso, and Togo, and connects worldwide.", exampleLittle: "Wave kindly to neighbours near and far", exampleYoung: "Name Ghana's three bordering countries", exampleFuture: "Explore ECOWAS cooperation and global issues", practiceTask: "Name one country bordering Ghana.", exercisePrompt: "Which country borders Ghana directly to the east?", expectedAnswer: "togo" },
    { strandIndex: 2, topic: "Natural Resources & Stewardship", concept: "Water, fertile land, timber, gold, and sunshine must be used wisely for future children.", exampleLittle: "Turn off taps tightly so clean water lasts", exampleYoung: "Distinguish renewable vs non-renewable resources", exampleFuture: "Analyze sustainable mining and forestry policies", practiceTask: "Name one natural resource found in Ghana.", exercisePrompt: "Is sunlight a renewable or non-renewable resource?", expectedAnswer: "renewable" },
    // Strand 3: People and Work (10)
    { strandIndex: 3, topic: "Needs vs Wants", concept: "Needs (water, food, shelter, health) come before wants (extra toys).", exampleLittle: "Sort drinking water vs a toy balloon", exampleYoung: "Plan a 20-cedi shopping list covering needs first", exampleFuture: "Analyze opportunity cost in household budgets", practiceTask: "Name two basic human needs.", exercisePrompt: "Is clean drinking water a need or a want?", expectedAnswer: "need" },
    { strandIndex: 3, topic: "Goods & Services", concept: "Goods are physical items you touch (bread); services are helpful actions (teaching).", exampleLittle: "Bread is a good; a haircut is a service", exampleYoung: "Classify 6 local businesses into goods or services", exampleFuture: "Analyze Ghana's agricultural, industrial, and service sectors", practiceTask: "Name one service provided in your town.", exercisePrompt: "Is teaching a good you put in a bag or a service?", expectedAnswer: "service" },
    { strandIndex: 3, topic: "Markets, Trade & Buying", concept: "Farmers, wholesalers, and market traders bring food from farms to kitchens.", exampleLittle: "Role-play buying tomatoes politely", exampleYoung: "Compare local markets with supermarkets", exampleFuture: "Understand supply, demand, and fair pricing", practiceTask: "Trace how maize travels from farm to market.", exercisePrompt: "Who sells fresh fruit and vegetables at community stalls?", expectedAnswer: "traders" },
    { strandIndex: 3, topic: "Saving & Smart Spending", concept: "Saving a little money regularly helps families reach big goals safely.", exampleLittle: "Drop spare coins into a savings box", exampleYoung: "Compare saving vs impulse spending", exampleFuture: "Understand simple interest and mobile money safety", practiceTask: "Name one goal worth saving up for.", exercisePrompt: "What builds up when you keep a little money aside regularly?", expectedAnswer: "savings" },
    { strandIndex: 3, topic: "Scarcity & Choices", concept: "Because time, water, and money are limited, people make thoughtful choices.", exampleLittle: "Choose one fruit when you have 2 cedis", exampleYoung: "Explain scarcity using classroom supplies", exampleFuture: "Model resource allocation in communities", practiceTask: "Name one limited resource at school.", exercisePrompt: "What economic term means resources are limited compared with wants?", expectedAnswer: "scarcity" },
    { strandIndex: 3, topic: "Jobs & Entrepreneurship", concept: "Entrepreneurs spot a community need and start helpful businesses.", exampleLittle: "Imagine baking tasty snacks to sell", exampleYoung: "Plan a mini school-fair lemonade or craft stall", exampleFuture: "Draft a simple business plan with costs and revenue", practiceTask: "Name one skill a good shopkeeper needs.", exercisePrompt: "What do we call someone who starts a new business to solve a need?", expectedAnswer: "entrepreneur" },
    { strandIndex: 3, topic: "Communication & News", concept: "Letters, radio, phones, and books connect people across distances.", exampleLittle: "Send a friendly drawing to a cousin", exampleYoung: "Compare radio broadcasts with newspapers", exampleFuture: "Verify digital news carefully before sharing", practiceTask: "Name one tool used to share news quickly.", exercisePrompt: "Which device lets towns hear live community news broadcasts?", expectedAnswer: "radio" },
    { strandIndex: 3, topic: "Cooperation & Trade Between Regions", concept: "Different regions grow different crops and trade so everyone enjoys variety.", exampleLittle: "Northern yam and southern fish shared nationwide", exampleYoung: "Map how goods travel between coast and north", exampleFuture: "Analyze regional specialization and ECOWAS trade", practiceTask: "Explain why regions trade food with each other.", exercisePrompt: "What helps regions share goods they do not all produce locally?", expectedAnswer: "trade" },
    { strandIndex: 3, topic: "Technology in Work", concept: "Tractors, solar pumps, and computers help workers save time and effort.", exampleLittle: "Notice how a calculator helps shopkeepers", exampleYoung: "Compare manual tools with modern machines", exampleFuture: "Assess digital skills needed for future careers", practiceTask: "Name one tool that helps farmers work faster.", exercisePrompt: "Does a tractor help farmers plough fields faster: yes or no?", expectedAnswer: "yes" },
    { strandIndex: 3, topic: "Preparing for Future Careers", concept: "Curiosity, reading, maths, and teamwork prepare students for every career.", exampleLittle: "Share what helpful job you want to try", exampleYoung: "Connect science and literacy to doctors and engineers", exampleFuture: "Plan personal learning goals for secondary school", practiceTask: "Name a job you think is interesting and why.", exercisePrompt: "Which school habit helps prepare for almost any career: reading or skipping class?", expectedAnswer: "reading" },
  ],
};

type StageKey = "explore" | "guided" | "everyday" | "mastery";

/**
 * A lesson sequence, not four copies of one lesson. Each stage has its own
 * teaching move, success criterion, section titles and practice framing.
 */
const STAGE_DEFINITIONS: ReadonlyArray<{
  key: StageKey;
  titlePrefix: string;
  descriptionVerb: string;
  objectiveVerb: string;
  objectiveSuffix: string;
  checkLabel: string;
  secondCheckLabel: string;
  reviewTitle: string;
  turnTitle: string;
  xpBonus: number;
}> = [
  {
    key: "explore",
    titlePrefix: "Explore",
    descriptionVerb: "Notice, name and explore",
    objectiveVerb: "notice and explain",
    objectiveSuffix: "",
    checkLabel: "Explore check",
    secondCheckLabel: "Look again",
    reviewTitle: "Notice and wonder",
    turnTitle: "Show what you notice",
    xpBonus: 0,
  },
  {
    key: "guided",
    titlePrefix: "Guided Practice",
    descriptionVerb: "Work step by step through",
    objectiveVerb: "work step by step through",
    objectiveSuffix: "",
    checkLabel: "Guided check",
    secondCheckLabel: "Extra step check",
    reviewTitle: "Step by step",
    turnTitle: "Guided practice",
    xpBonus: 2,
  },
  {
    key: "everyday",
    titlePrefix: "Everyday & Ghana Context",
    descriptionVerb: "Use in everyday Ghanaian life",
    objectiveVerb: "use",
    objectiveSuffix: " in an everyday situation",
    checkLabel: "Everyday check",
    secondCheckLabel: "Everyday check 2",
    reviewTitle: "Everyday Ghana connection",
    turnTitle: "Everyday challenge",
    xpBonus: 4,
  },
  {
    key: "mastery",
    titlePrefix: "Mastery Check",
    descriptionVerb: "Explain and apply independently",
    objectiveVerb: "explain and apply",
    objectiveSuffix: " independently",
    checkLabel: "Mastery check",
    secondCheckLabel: "Independent check",
    reviewTitle: "Mastery review",
    turnTitle: "Mastery challenge",
    xpBonus: 5,
  },
] as const;

/** Subject-level real-world framing and the mistake teachers see most often. */
const SUBJECT_FLAVOR: Record<
  SubjectCode,
  { setting: string; materials: string; misconception: string }
> = {
  mathematics: {
    setting:
      "At a market stall in Accra, counting goods, sharing money and checking change all use this idea.",
    materials: "bottle caps, stones, sticks or counters",
    misconception: "rushing the steps or skipping the place-value check",
  },
  "science-stem": {
    setting:
      "In a school garden, beside a river or at home, careful observing and fair testing bring this idea to life.",
    materials: "a notebook, a ruler, clean water and everyday safe objects",
    misconception: "guessing an answer before observing or measuring",
  },
  "language-literacy": {
    setting:
      "At home, in class or at a community gathering, listening carefully and speaking clearly use this idea.",
    materials: "a storybook, a speaking partner and a quiet listening ear",
    misconception: "reading too quickly and missing the sounds inside the word",
  },
  "creative-arts": {
    setting:
      "With cloth, paper or safe found materials from around the home, you can show this idea in your own way.",
    materials: "paper, coloured cloth, crayons and safe found objects",
    misconception: "copying someone else instead of explaining your own choices",
  },
  "music-rhythm": {
    setting:
      "With drums, claps and songs at a community gathering, this idea becomes something you can hear and feel.",
    materials: "a drum, clapping hands and a steady counting voice",
    misconception: "rushing the beat instead of keeping a steady pulse",
  },
  "social-studies": {
    setting:
      "In your family, school and community, this idea helps you understand how people live, work and care for one another.",
    materials: "a map, family stories and observations from your community",
    misconception: "describing one person's experience as if it were everyone's experience",
  },
};

export type GeneratedExpandedLesson = {
  lesson: {
    id: string;
    subjectId: string;
    code: string;
    title: string;
    description: string;
    difficulty: number;
    estimatedMinutes: number;
    isPublished: boolean;
    status: string;
    sortOrder: number;
    minAge: number;
    maxAge: number;
    xpReward: number;
  };
  sections: Array<{
    id: string;
    lessonId: string;
    position: number;
    title: string;
    content: string;
    examples: string;
  }>;
  exercise: {
    id: string;
    lessonId: string;
    sectionId: string;
    position: number;
    prompt: string;
    expectedAnswer: string;
  };
  exercise2: {
    id: string;
    lessonId: string;
    sectionId: string;
    position: number;
    prompt: string;
    expectedAnswer: string;
  };
  objective: {
    id: string;
    lessonId: string;
    position: number;
    description: string;
  };
  curriculumMap: {
    id: string;
    lessonId: string;
    curriculumSubjectId: string;
  };
  fullMap: {
    id: string;
    lessonId: string;
    curriculumId: string;
    curriculumSubjectId: string;
    strandId: string;
    sourceReference: string;
  };
};

/**
 * Generates 516 lessons per subject across all 6 MAKENNA LAB subjects (3,096 total),
 * aligned with existing strands, age bands (5–7, 8–11, 12–15), and XP/exercise workflows.
 *
 * Every topic/band produces a four-lesson sequence (explore → guided → everyday →
 * mastery). Each stage has its own success criterion, teaching text, examples and
 * challenge so the four lessons are not copies of one another.
 */
export function buildExpandedLessonsCatalog(): GeneratedExpandedLesson[] {
  const result: GeneratedExpandedLesson[] = [];
  const subjectEntries = Object.entries(TOPIC_BANK) as Array<[SubjectCode, readonly TopicSeed[]]>;

  for (const [subjectCode, topics] of subjectEntries) {
    const shortKey = SUBJECT_SHORT_KEY[subjectCode];
    const strandKey = SUBJECT_STRAND_KEY[subjectCode];
    const subjectStrands = CORE_CURRICULUM_STRANDS.find((s) => s.subjectCode === subjectCode)?.strands ?? [];
    const secondChecks = SECOND_CHECKS[subjectCode];
    let counter = 1;

    for (const topic of topics) {
      const strandName = subjectStrands[topic.strandIndex]?.name ?? "Core Strand";
      const strandId = `strand-core-${strandKey}-${topic.strandIndex + 1}`;

      for (const band of AGE_BANDS) {
        const ageExample =
          band.code === "little_explorers"
            ? topic.exampleLittle
            : band.code === "young_discoverers"
              ? topic.exampleYoung
              : topic.exampleFuture;

        for (const stage of STAGE_DEFINITIONS) {
          const numStr = String(counter).padStart(3, "0");
          const lid = `lx-${shortKey}-${numStr}`; // max 11 chars (fits varchar(36))
          const secIds = [1, 2, 3, 4].map((position) => `sx-${shortKey}-${numStr}-${position}`);
          const exId = `ex-${shortKey}-${numStr}-1`;
          const mapId = `mx-${shortKey}-${numStr}`;
          const fullMapId = `fmx-${shortKey}-${numStr}`;
          const objectiveId = `lox-${shortKey}-${numStr}`;
          const code = `${subjectCode}-x-${numStr}`; // max 25 chars (fits varchar(60))
          const narrative = buildStageNarrative(stage, topic, band, ageExample, subjectCode);
          const secondCheck = secondChecks[topic.topic];
          if (!secondCheck) {
            throw new Error(`Missing second graded check for "${subjectCode}: ${topic.topic}"`);
          }

          result.push({
            lesson: {
              id: lid,
              subjectId: `subject-${subjectCode}`,
              code,
              title: `${topic.topic}: ${stage.titlePrefix} (${band.label.split(" ")[0]})`,
              description: `${stage.descriptionVerb} ${topic.topic.toLowerCase()} within ${strandName} for ${band.label}.`,
              difficulty: band.difficulty,
              estimatedMinutes: band.estimatedMinutes,
              isPublished: true,
              status: "published",
              sortOrder: 100 + counter,
              minAge: band.minAge,
              maxAge: band.maxAge,
              xpReward: band.xpReward + stage.xpBonus,
            },
            sections: narrative.sections.map((section, index) => ({
              id: secIds[index],
              lessonId: lid,
              position: index + 1,
              title: section.title,
              content: section.content,
              examples: section.examples,
            })),
            exercise: {
              id: exId,
              lessonId: lid,
              sectionId: secIds[3],
              position: 1,
              prompt: `${stage.checkLabel}: ${topic.exercisePrompt}`,
              expectedAnswer: topic.expectedAnswer,
            },
            exercise2: {
              id: `${exId.slice(0, -1)}2`,
              lessonId: lid,
              sectionId: secIds[3],
              position: 2,
              prompt: `${stage.secondCheckLabel}: ${secondCheck.prompt}`,
              expectedAnswer: secondCheck.answer,
            },
            objective: {
              id: objectiveId,
              lessonId: lid,
              position: 1,
              description: `${narrative.goal} Common mistake to avoid: ${narrative.misconception}.`,
            },
            curriculumMap: {
              id: mapId,
              lessonId: lid,
              curriculumSubjectId: `curriculum-subject-${subjectCode}`,
            },
            fullMap: {
              id: fullMapId,
              lessonId: lid,
              curriculumId: "curriculum-makenna-core",
              curriculumSubjectId: `curriculum-subject-${subjectCode}`,
              strandId,
              sourceReference: CORE_CURRICULUM_STRAND_SOURCE,
            },
          });

          counter += 1;
        }
      }
    }
  }

  return result;
}

/** Subject short keys used by the real `strand-core-*` taxonomy IDs. */
const SUBJECT_STRAND_KEY: Record<SubjectCode, string> = {
  mathematics: "math",
  "science-stem": "sci",
  "language-literacy": "lang",
  "creative-arts": "art",
  "music-rhythm": "music",
  "social-studies": "social",
};

function buildStageNarrative(
  stage: (typeof STAGE_DEFINITIONS)[number],
  topic: TopicSeed,
  band: (typeof AGE_BANDS)[number],
  ageExample: string,
  subjectCode: SubjectCode,
) {
  const flavor = SUBJECT_FLAVOR[subjectCode];
  const focus = topic.topic.toLowerCase();
  const practice = topic.practiceTask.replace(/[.!?]+$/, "");
  const goal = `I can ${stage.objectiveVerb} ${focus}${stage.objectiveSuffix} and give a reason for my thinking.`;

  const lens: Record<StageKey, string> = {
    explore: `In this exploration, look for ${focus} in the example and name what you notice.`,
    guided: `In guided practice, break ${focus} into small steps and check each step.`,
    everyday: `In everyday life, ${focus} helps you ${practice.toLowerCase()}.`,
    mastery: `In the mastery check, explain why ${focus} works without help.`,
  };

  const stageBody: Record<StageKey, string> = {
    explore: `Look carefully at the example: ${ageExample}. Ask yourself: What do I notice? What changes? What stays the same? ${topic.practiceTask} Point to the part of the example that shows ${focus}.`,
    guided: `Follow these steps. Step 1: Read the big idea aloud. Step 2: Copy the example (${ageExample}). Step 3: ${topic.practiceTask} Step 4: Compare your answer with the example. If the two do not match, find the step that went wrong and try again.`,
    everyday: `${flavor.setting} ${topic.practiceTask} Use the example (${ageExample}) to help you. Talk about how ${focus} makes the everyday task easier, safer or fairer.`,
    mastery: `Review: ${topic.concept} Now work without help. ${topic.practiceTask} Use the example (${ageExample}) to check your reasoning, then explain your answer in one or two sentences.`,
  };

  const challenge: Record<StageKey, string> = {
    explore: `Draw or build one more example of ${focus} using ${flavor.materials}.`,
    guided: `Teach the step you found hardest to a partner, then swap and check each other's work.`,
    everyday: `Find one more place at home or in your community where ${focus} is useful.`,
    mastery: `Write your own question about ${topic.topic} and answer it without looking at the example.`,
  };

  return {
    goal,
    misconception: flavor.misconception,
    sections: [
      {
        title: "Learning goal",
        content: `${goal} Success looks like this: I can use ${flavor.materials} to show ${focus}, and I can answer a check question about it.`,
        examples: goal,
      },
      {
        title: "Big idea",
        content: `${lens[stage.key]} ${topic.concept} Example for ${band.label}: ${ageExample}.`,
        examples: ageExample,
      },
      {
        title: stage.reviewTitle,
        content: stageBody[stage.key],
        examples: topic.practiceTask,
      },
      {
        title: stage.turnTitle,
        content: `Your turn: ${topic.practiceTask} Challenge: ${challenge[stage.key]} Then answer the check question to earn ${band.xpReward + stage.xpBonus} XP.`,
        examples: challenge[stage.key],
      },
    ],
  };
}

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function isTransientConnectionError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    const code = (current as { code?: string }).code;
    if (code === "ECONNRESET" || code === "PROTOCOL_CONNECTION_LOST" || code === "ETIMEDOUT" || code === "EPIPE") {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

async function withRetry<T>(label: string, fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isTransientConnectionError(error) || attempt === attempts) {
        throw error;
      }
      const delayMs = attempt * 1000;
      console.warn(`[seed] ${label} failed with a transient connection error (attempt ${attempt}/${attempts}); retrying in ${delayMs}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

/**
 * Idempotently seeds all 3,096 expanded subject lessons (516 per subject) in batches
 * so TiDB/MySQL handles the full catalog quickly without hitting packet limits.
 *
 * Only rows generated here (`lx-*`, `sx-*`, `ex-*`, `mx-*`, `fmx-*`, `lox-*`) are
 * written. Hand-authored lessons and their quizzes are never deleted or overwritten,
 * and existing generated rows are refreshed in place so learner progress survives.
 */
export async function seedExpandedSubjectLessons(): Promise<{
  lessonsSeeded: number;
  sectionsSeeded: number;
  exercisesSeeded: number;
  objectivesSeeded: number;
  mappingsSeeded: number;
}> {
  const generated = buildExpandedLessonsCatalog();
  const lessonRows = generated.map((g) => g.lesson);
  const sectionRows = generated.flatMap((g) => g.sections);
  const exerciseRows = generated.flatMap((g) => [g.exercise, g.exercise2]);
  const objectiveRows = generated.map((g) => g.objective);
  const mapRows = generated.map((g) => g.curriculumMap);
  const fullMapRows = generated.map((g) => g.fullMap);

  // Smaller batches keep each statement/packet well under TiDB/MySQL limits and
  // avoid connection resets (ECONNRESET) on text-heavy rows.
  for (const batch of chunkArray(lessonRows, 100)) {
    await withRetry("lessons batch", () =>
      db
        .insert(lessons)
        .values(batch)
        .onDuplicateKeyUpdate({
          set: {
            title: sql`values(title)`,
            description: sql`values(description)`,
            difficulty: sql`values(difficulty)`,
            estimatedMinutes: sql`values(estimated_minutes)`,
            status: sql`values(status)`,
            isPublished: sql`values(is_published)`,
            sortOrder: sql`values(sort_order)`,
            minAge: sql`values(min_age)`,
            maxAge: sql`values(max_age)`,
            xpReward: sql`values(xp_reward)`,
          },
        }),
    );
  }

  for (const batch of chunkArray(mapRows, 100)) {
    await withRetry("lesson curriculum map batch", () =>
      db
        .insert(lessonCurriculumMap)
        .values(batch)
        .onDuplicateKeyUpdate({ set: { id: sql`id` } }),
    );
  }

  for (const batch of chunkArray(fullMapRows, 100)) {
    await withRetry("lesson curriculum mappings batch", () =>
      db
        .insert(lessonCurriculumMappings)
        .values(batch)
        .onDuplicateKeyUpdate({ set: { id: sql`id` } }),
    );
  }

  for (const batch of chunkArray(objectiveRows, 100)) {
    await withRetry("lesson objectives batch", () =>
      db
        .insert(lessonObjectives)
        .values(batch)
        .onDuplicateKeyUpdate({
          set: {
            position: sql`values(position)`,
            description: sql`values(description)`,
          },
        }),
    );
  }

  for (const batch of chunkArray(sectionRows, 50)) {
    await withRetry("lesson sections batch", () =>
      db
        .insert(lessonSections)
        .values(batch)
        .onDuplicateKeyUpdate({
          set: {
            position: sql`values(position)`,
            title: sql`values(title)`,
            content: sql`values(content)`,
            examples: sql`values(examples)`,
          },
        }),
    );
  }

  for (const batch of chunkArray(exerciseRows, 50)) {
    await withRetry("lesson exercises batch", () =>
      db
        .insert(lessonExercises)
        .values(batch)
        .onDuplicateKeyUpdate({
          set: {
            sectionId: sql`values(section_id)`,
            position: sql`values(position)`,
            prompt: sql`values(prompt)`,
            expectedAnswer: sql`values(expected_answer)`,
          },
        }),
    );
  }

  return {
    lessonsSeeded: lessonRows.length,
    sectionsSeeded: sectionRows.length,
    exercisesSeeded: exerciseRows.length,
    objectivesSeeded: objectiveRows.length,
    mappingsSeeded: fullMapRows.length,
  };
}
