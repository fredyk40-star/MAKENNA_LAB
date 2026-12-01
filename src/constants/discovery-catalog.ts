export type DiscoveryDomain =
  | "All"
  | "Animals & Habitats"
  | "Plants & Farms"
  | "Weather & Seasons"
  | "Water & Rivers"
  | "Healthy Body"
  | "Space & Sky"
  | "Energy & Light"
  | "Materials & Matter"
  | "Community & Transport"
  | "Earth & Conservation";

export type DiscoveryExpedition = {
  id: string;
  number: number;
  domain: Exclude<DiscoveryDomain, "All">;
  icon: string;
  title: string;
  fact: string;
  question: {
    prompt: string;
    choices: [string, string, string];
    answer: string;
    explanation: string;
  };
};

export const DISCOVERY_DOMAINS: readonly DiscoveryDomain[] = [
  "All",
  "Animals & Habitats",
  "Plants & Farms",
  "Weather & Seasons",
  "Water & Rivers",
  "Healthy Body",
  "Space & Sky",
  "Energy & Light",
  "Materials & Matter",
  "Community & Transport",
  "Earth & Conservation",
] as const;

type ScienceSeed = {
  domain: Exclude<DiscoveryDomain, "All">;
  icon: string;
  subject: string;
  factCore: string;
  correctAction: string;
  distractorA: string;
  distractorB: string;
};

// 100 real-world science subjects (10 per domain)
const SCIENCE_SEEDS: readonly ScienceSeed[] = [
  // Animals & Habitats (10)
  { domain: "Animals & Habitats", icon: "🦁", subject: "Savannah Lion", factCore: "Lions live in grassy savannahs and rest in the shade during hot afternoons.", correctAction: "Grassland savannah", distractorA: "Deep ocean trench", distractorB: "Frozen glacier" },
  { domain: "Animals & Habitats", icon: "🐘", subject: "African Elephant", factCore: "Elephants use their long trunks to drink water, smell food, and greet family.", correctAction: "Drink water and grab food", distractorA: "Fly above clouds", distractorB: "Breathe underwater" },
  { domain: "Animals & Habitats", icon: "🐢", subject: "Sea Turtle", factCore: "Sea turtles swim with flippers and return to sandy beaches to lay eggs.", correctAction: "Sandy beaches", distractorA: "Tall mountain tops", distractorB: "Dry desert dunes" },
  { domain: "Animals & Habitats", icon: "🐝", subject: "Honeybee", factCore: "Bees carry pollen from flower to flower, helping fruit and crops grow.", correctAction: "Carry pollen between flowers", distractorA: "Turn stones into soil", distractorB: "Freeze lake water" },
  { domain: "Animals & Habitats", icon: "🐸", subject: "Pond Frog", factCore: "Frogs are amphibians that begin life as tadpoles in water before hopping on land.", correctAction: "Start as tadpoles in water", distractorA: "Hatch with feathers", distractorB: "Live inside volcanoes" },
  { domain: "Animals & Habitats", icon: "🦜", subject: "Forest Parrot", factCore: "Parrots use strong curved beaks to crack seeds, nuts, and fruit.", correctAction: "Crack seeds and fruit", distractorA: "Dig deep ocean caves", distractorB: "Spin silk webs" },
  { domain: "Animals & Habitats", icon: "🐐", subject: "Village Goat", factCore: "Goats are mammals that need clean water, plants to eat, and dry shelter.", correctAction: "Clean water and plants", distractorA: "Plastic bottles", distractorB: "Engine oil" },
  { domain: "Animals & Habitats", icon: "🦋", subject: "Butterfly", factCore: "A caterpillar transforms inside a chrysalis into a colourful winged butterfly.", correctAction: "Caterpillar to butterfly", distractorA: "Fish to lizard", distractorB: "Seed to pebble" },
  { domain: "Animals & Habitats", icon: "🐟", subject: "Tilapia Fish", factCore: "Fish breathe dissolved oxygen from water using gills on the sides of their heads.", correctAction: "Gills", distractorA: "Feathers", distractorB: "Hooves" },
  { domain: "Animals & Habitats", icon: "🪱", subject: "Earthworm", factCore: "Earthworms loosen garden soil as they tunnel, letting air and water reach roots.", correctAction: "Loosen soil for plant roots", distractorA: "Block sunlight", distractorB: "Freeze tree bark" },

  // Plants & Farms (10)
  { domain: "Plants & Farms", icon: "🥭", subject: "Mango Tree", factCore: "Mango trees use green leaves and sunlight to make food and grow sweet fruit.", correctAction: "Sunlight, water, and air", distractorA: "Darkness and salt", distractorB: "Glue and metal" },
  { domain: "Plants & Farms", icon: "🍫", subject: "Cocoa Pod", factCore: "Ghanaian cocoa trees grow pods on their trunks that farmers harvest for chocolate.", correctAction: "Cocoa tree trunks", distractorA: "Ocean coral reefs", distractorB: "Pine cones" },
  { domain: "Plants & Farms", icon: "🌽", subject: "Maize Plant", factCore: "Maize roots anchor the tall stalk in soil and absorb water and minerals.", correctAction: "Roots", distractorA: "Clouds", distractorB: "Petals" },
  { domain: "Plants & Farms", icon: "🌱", subject: "Bean Seed", factCore: "A bean seed sprouts when warmth and moisture wake the tiny plant inside.", correctAction: "Warmth and water", distractorA: "Loud music", distractorB: "Ice cubes" },
  { domain: "Plants & Farms", icon: "🌴", subject: "Coconut Palm", factCore: "Coconut palms thrive in coastal sand and their seeds can float across water.", correctAction: "Float on water", distractorA: "Fly like birds", distractorB: "Burrow underground" },
  { domain: "Plants & Farms", icon: "🍠", subject: "Yam Tuber", factCore: "Yams store starchy energy underground so the plant can grow strong vines.", correctAction: "Underground", distractorA: "On power lines", distractorB: "In rainclouds" },
  { domain: "Plants & Farms", icon: "🌻", subject: "Sunflower", factCore: "Young sunflowers turn toward bright sunlight to help their leaves gather energy.", correctAction: "Sunlight", distractorA: "Moonlight only", distractorB: "Shadows" },
  { domain: "Plants & Farms", icon: "🌾", subject: "Rice Paddy", factCore: "Rice plants grow well in warm, wet fields with plenty of water.", correctAction: "Warm wet fields", distractorA: "Frozen caves", distractorB: "Dry concrete roofs" },
  { domain: "Plants & Farms", icon: "🍌", subject: "Plantain Plant", factCore: "Plantain leaves are wide to catch tropical sunlight and rain.", correctAction: "Catch sunlight and rain", distractorA: "Store snow", distractorB: "Glow in the dark" },
  { domain: "Plants & Farms", icon: "🌿", subject: "Green Leaf", factCore: "Leaves contain chlorophyll, which gives them their green colour and absorbs light.", correctAction: "Absorb light to make food", distractorA: "Pump blood", distractorB: "Melt rocks" },

  // Weather & Seasons (10)
  { domain: "Weather & Seasons", icon: "☀️", subject: "Morning Sun", factCore: "The Sun warms Earth's land, oceans, and air each day.", correctAction: "Warmth and light", distractorA: "Frost and hail only", distractorB: "Darkness" },
  { domain: "Weather & Seasons", icon: "🌧️", subject: "Rainy Season", factCore: "Rain clouds form when water vapour cools high in the sky into droplets.", correctAction: "Water vapour cooling", distractorA: "Trees shaking leaves", distractorB: "Sand melting" },
  { domain: "Weather & Seasons", icon: "🌬️", subject: "Harmattan Breeze", factCore: "The dry Harmattan wind blows cool, dusty air across West Africa in the dry season.", correctAction: "Dry and dusty breeze", distractorA: "Snowstorm", distractorB: "Ocean tsunami" },
  { domain: "Weather & Seasons", icon: "🌈", subject: "Rainbow Arc", factCore: "A rainbow appears when sunlight bends and splits inside tiny raindrops.", correctAction: "Sunlight and raindrops", distractorA: "Moonlight and smoke", distractorB: "Thunder and sand" },
  { domain: "Weather & Seasons", icon: "☁️", subject: "Cumulus Cloud", factCore: "Puffy white clouds float in the sky and hold billions of tiny water droplets.", correctAction: "Tiny water droplets", distractorA: "Cotton wool", distractorB: "White chalk dust" },
  { domain: "Weather & Seasons", icon: "⛈️", subject: "Thunderstorm", factCore: "During lightning and thunder, staying indoors with an adult keeps you safe.", correctAction: "Stay indoors safely", distractorA: "Stand under a tall tree", distractorB: "Fly a metal kite" },
  { domain: "Weather & Seasons", icon: "🌡️", subject: "Thermometer", factCore: "A thermometer measures how warm or cool the air is.", correctAction: "Temperature", distractorA: "Wind direction", distractorB: "Soil weight" },
  { domain: "Weather & Seasons", icon: "💨", subject: "Sea Breeze", factCore: "Air moving from cooler sea toward warmer land creates a refreshing sea breeze.", correctAction: "Moving air", distractorA: "Falling rocks", distractorB: "Spinning magnets" },
  { domain: "Weather & Seasons", icon: "🌤️", subject: "UV Sun Care", factCore: "Wearing a hat and drinking water helps protect your body on very sunny days.", correctAction: "Hat and clean water", distractorA: "Heavy winter coat", distractorB: "Skipping water" },
  { domain: "Weather & Seasons", icon: "🌦️", subject: "Weather Journal", factCore: "Observing clouds, wind, and rain each day helps us notice weather patterns.", correctAction: "Notice weather patterns", distractorA: "Stop the wind", distractorB: "Move the Moon" },

  // Water & Rivers (10)
  { domain: "Water & Rivers", icon: "💧", subject: "Water Cycle", factCore: "Sun heat evaporates water from rivers and oceans into vapour that later falls as rain.", correctAction: "Evaporation and rain", distractorA: "Rocks turning to steam", distractorB: "Leaves turning to salt" },
  { domain: "Water & Rivers", icon: "🏞️", subject: "Volta River", factCore: "Rivers carry fresh water across land and support fish, farms, and hydroelectricity.", correctAction: "Fresh water and fish", distractorA: "Molten lava", distractorB: "Salty glaciers" },
  { domain: "Water & Rivers", icon: "🌊", subject: "Atlantic Coast", factCore: "Ocean water tastes salty because it holds dissolved mineral salts.", correctAction: "Salty mineral water", distractorA: "Fresh drinking milk", distractorB: "Sweet mango juice" },
  { domain: "Water & Rivers", icon: "🚰", subject: "Safe Drinking Water", factCore: "Water must be clean and treated or boiled before we drink it.", correctAction: "Clean and safe water", distractorA: "Muddy puddle water", distractorB: "Soapy bath water" },
  { domain: "Water & Rivers", icon: "🧊", subject: "Ice Cube", factCore: "Liquid water freezes into solid ice when cooled to zero degrees Celsius.", correctAction: "Freezing water", distractorA: "Boiling oil", distractorB: "Mixing sand" },
  { domain: "Water & Rivers", icon: "♨️", subject: "Water Vapour", factCore: "When water is heated, it evaporates into invisible water vapour in the air.", correctAction: "Invisible gas in air", distractorA: "Solid crystal rock", distractorB: "Yellow sand" },
  { domain: "Water & Rivers", icon: "⛵", subject: "Floating Boat", factCore: "Objects float when the upward push of water balances their weight.", correctAction: "Upward push of water", distractorA: "Color of the paint", distractorB: "Loud horn sound" },
  { domain: "Water & Rivers", icon: "🚿", subject: "Saving Water", factCore: "Turning off the tap while soaping your hands saves clean water for everyone.", correctAction: "Turn off tap while soaping", distractorA: "Leave tap running all day", distractorB: "Pour water on roads" },
  { domain: "Water & Rivers", icon: "🌧️", subject: "Rainwater Tank", factCore: "Collecting clean rainwater in covered tanks helps gardens during dry months.", correctAction: "Covered rainwater tanks", distractorA: "Open dusty buckets", distractorB: "Paper bags" },
  { domain: "Water & Rivers", icon: "🏖️", subject: "River Sand", factCore: "Moving water slowly wears rocks down into smooth pebbles and sand.", correctAction: "Wears rocks into sand", distractorA: "Turns sand into metal", distractorB: "Freezes pebbles forever" },

  // Healthy Body (10)
  { domain: "Healthy Body", icon: "🧼", subject: "Handwashing", factCore: "Washing hands with soap for 20 seconds removes dirt and tiny germs.", correctAction: "Soap and clean water", distractorA: "Wiping on dry grass", distractorB: "Dusting with chalk" },
  { domain: "Healthy Body", icon: "🪥", subject: "Brushing Teeth", factCore: "Brushing teeth morning and night keeps gums healthy and prevents cavities.", correctAction: "Morning and night", distractorA: "Once a year", distractorB: "Only after sleeping" },
  { domain: "Healthy Body", icon: "🥗", subject: "Balanced Meal", factCore: "Fruits, vegetables, grains, and protein foods help bodies grow and stay strong.", correctAction: "Varied nutritious foods", distractorA: "Only sugary sweets", distractorB: "Skipping meals" },
  { domain: "Healthy Body", icon: "😴", subject: "Night Sleep", factCore: "Good sleep helps your brain remember what you learned and rests your muscles.", correctAction: "Helps brain and body rest", distractorA: "Makes you forget faster", distractorB: "Stops your heart" },
  { domain: "Healthy Body", icon: "🏃", subject: "Active Play", factCore: "Running, skipping, and stretching make your heart and lungs stronger.", correctAction: "Heart and lungs", distractorA: "Only fingernails", distractorB: "Shoe laces" },
  { domain: "Healthy Body", icon: "👀", subject: "Five Senses", factCore: "We see with eyes, hear with ears, smell with noses, taste with tongues, and feel with skin.", correctAction: "Eyes, ears, nose, tongue, skin", distractorA: "Elbows and knees", distractorB: "Hair and hats" },
  { domain: "Healthy Body", icon: "🦴", subject: "Human Skeleton", factCore: "Bones form a sturdy frame inside your body and protect organs like the heart and brain.", correctAction: "Support and protect organs", distractorA: "Digest lunch", distractorB: "Make hair grow" },
  { domain: "Healthy Body", icon: "🫁", subject: "Deep Breathing", factCore: "When you breathe in, your lungs fill with fresh air containing oxygen.", correctAction: "Lungs", distractorA: "Stomach", distractorB: "Heels" },
  { domain: "Healthy Body", icon: "❤️", subject: "Heartbeat", factCore: "Your heart is a muscle that pumps blood around your entire body.", correctAction: "Pumps blood", distractorA: "Chews food", distractorB: "Blinks eyelids" },
  { domain: "Healthy Body", icon: "🍎", subject: "Fruit Vitamins", factCore: "Fresh fruits like oranges and pawpaw give vitamins that help protect against illness.", correctAction: "Vitamins for health", distractorA: "Rust and dust", distractorB: "Heavy stones" },

  // Space & Sky (10)
  { domain: "Space & Sky", icon: "🌍", subject: "Planet Earth", factCore: "Earth spins once every 24 hours, giving us daytime when we face the Sun and night when we turn away.", correctAction: "Earth spinning on its axis", distractorA: "Clouds covering lamps", distractorB: "Wind blowing stars" },
  { domain: "Space & Sky", icon: "🌙", subject: "Earth's Moon", factCore: "The Moon shines at night because it reflects light from the Sun.", correctAction: "Reflects sunlight", distractorA: "Burns like wood", distractorB: "Uses batteries" },
  { domain: "Space & Sky", icon: "🪐", subject: "Saturn's Rings", factCore: "Saturn is famous for bright rings made of billions of ice and rock pieces.", correctAction: "Ice and rock rings", distractorA: "Gold ribbons", distractorB: "Rainbow paint" },
  { domain: "Space & Sky", icon: "☀️", subject: "Our Star Sun", factCore: "The Sun is a huge glowing star at the centre of our solar system.", correctAction: "A star", distractorA: "A small moon", distractorB: "A comet" },
  { domain: "Space & Sky", icon: "🚀", subject: "Space Rocket", factCore: "Rockets push hot gas downward to lift satellites and astronauts into space.", correctAction: "Push upward into space", distractorA: "Swim through soil", distractorB: "Roll on rails" },
  { domain: "Space & Sky", icon: "🔭", subject: "Telescope", factCore: "Astronomers use telescopes to see distant stars, moons, and planets more clearly.", correctAction: "Observe distant sky objects", distractorA: "Listen under water", distractorB: "Bake bread" },
  { domain: "Space & Sky", icon: "⭐", subject: "Night Stars", factCore: "Stars look tiny because they are very far away from Earth.", correctAction: "Very far away", distractorA: "Smaller than ants", distractorB: "Made of paper" },
  { domain: "Space & Sky", icon: "🛰️", subject: "Weather Satellite", factCore: "Satellites orbit Earth high in space and send back photos of clouds and storms.", correctAction: "Track clouds and weather", distractorA: "Cook dinner", distractorB: "Water gardens" },
  { domain: "Space & Sky", icon: "🔴", subject: "Planet Mars", factCore: "Mars looks reddish because iron dust covers much of its rocky ground.", correctAction: "Red iron dust", distractorA: "Red tomato soup", distractorB: "Crimson trees" },
  { domain: "Space & Sky", icon: "🌌", subject: "Milky Way", factCore: "Our solar system belongs to a giant galaxy of stars called the Milky Way.", correctAction: "A galaxy of stars", distractorA: "A dairy farm", distractorB: "An ocean river" },

  // Energy & Light (10)
  { domain: "Energy & Light", icon: "💡", subject: "Electric Lamp", factCore: "An electric circuit needs a complete loop so electricity can light a bulb.", correctAction: "A complete loop", distractorA: "A broken wire", distractorB: "Wet tissue" },
  { domain: "Energy & Light", icon: "🔆", subject: "Solar Panel", factCore: "Solar panels capture sunlight and turn it into clean electrical energy.", correctAction: "Sunlight", distractorA: "Moonlight shadows", distractorB: "Loud clapping" },
  { domain: "Energy & Light", icon: "👤", subject: "Shadow Shape", factCore: "A shadow forms when an opaque object blocks light from passing through.", correctAction: "Blocking light", distractorA: "Painting the floor", distractorB: "Cooling the wind" },
  { domain: "Energy & Light", icon: "🪞", subject: "Mirror Reflection", factCore: "Smooth shiny surfaces like mirrors bounce light straight back so you see your reflection.", correctAction: "Reflects light", distractorA: "Swallows sound", distractorB: "Freezes air" },
  { domain: "Energy & Light", icon: "🥁", subject: "Sound Vibration", factCore: "When a drumhead is tapped, it vibrates quickly and creates sound waves in the air.", correctAction: "Vibrations", distractorA: "Magnets", distractorB: "Shadows" },
  { domain: "Energy & Light", icon: "🧲", subject: "Bar Magnet", factCore: "Magnets attract materials made of iron and steel, but not wood or plastic.", correctAction: "Iron and steel", distractorA: "Wooden spoons", distractorB: "Rubber erasers" },
  { domain: "Energy & Light", icon: "🔋", subject: "Battery Safety", factCore: "Batteries store chemical energy for torches and radios, and should be recycled safely.", correctAction: "Chemical energy", distractorA: "Wind gusts", distractorB: "Raindrops" },
  { domain: "Energy & Light", icon: "🔦", subject: "Flashlight Beam", factCore: "Light travels in straight lines until it hits an object or mirror.", correctAction: "Straight lines", distractorA: "Curly knots", distractorB: "Slow circles" },
  { domain: "Energy & Light", icon: "⚡", subject: "Plug Safety", factCore: "Keep wet hands away from electrical plugs and sockets because water conducts electricity.", correctAction: "Keep hands dry", distractorA: "Splash water near sockets", distractorB: "Pull cords hard" },
  { domain: "Energy & Light", icon: "🔥", subject: "Heat Transfer", factCore: "Heat moves from warmer objects to cooler ones, like warm tea warming a metal spoon.", correctAction: "Warmer to cooler", distractorA: "Ice to fire only", distractorB: "Nowhere at all" },

  // Materials & Matter (10)
  { domain: "Materials & Matter", icon: "🪨", subject: "Solid Rock", factCore: "Solids like rocks and wooden blocks keep their own shape unless broken or carved.", correctAction: "Keeps its own shape", distractorA: "Flows like juice", distractorB: "Fills every room like air" },
  { domain: "Materials & Matter", icon: "🥛", subject: "Liquid Milk", factCore: "Liquids can pour and take the shape of whichever cup or bowl holds them.", correctAction: "Takes the container's shape", distractorA: "Stands like a brick", distractorB: "Floats to the ceiling" },
  { domain: "Materials & Matter", icon: "🎈", subject: "Air Gas", factCore: "Air is a mixture of gases all around us; you feel it when wind pushes a kite.", correctAction: "Gas all around us", distractorA: "Heavy stone", distractorB: "Sweet syrup" },
  { domain: "Materials & Matter", icon: "🪵", subject: "Timber Wood", factCore: "Wood comes from trees, floats on water, and is strong enough for tables and chairs.", correctAction: "Trees", distractorA: "Oceans", distractorB: "Clouds" },
  { domain: "Materials & Matter", icon: "🪟", subject: "Clear Glass", factCore: "Window glass is transparent so sunlight passes into classrooms while keeping wind out.", correctAction: "Lets light pass through", distractorA: "Blocks all daylight", distractorB: "Bends like rubber" },
  { domain: "Materials & Matter", icon: "🧶", subject: "Cotton Thread", factCore: "Soft cotton fibres are spun into thread and woven into breathable cloth.", correctAction: "Cotton plants", distractorA: "Sand dunes", distractorB: "Iron rocks" },
  { domain: "Materials & Matter", icon: "🏺", subject: "Pottery Clay", factCore: "Wet clay is soft to shape into bowls and becomes hard when baked in a hot kiln.", correctAction: "Soft when wet, hard when baked", distractorA: "Melts into air", distractorB: "Bounces like a ball" },
  { domain: "Materials & Matter", icon: "☔", subject: "Waterproof Raincoat", factCore: "Waterproof materials stop raindrops from soaking through to your clothes.", correctAction: "Keeps water out", distractorA: "Soaks up puddles", distractorB: "Dissolves in rain" },
  { domain: "Materials & Matter", icon: "🧂", subject: "Salt Dissolving", factCore: "Stirring salt into warm water makes it dissolve into a clear salty solution.", correctAction: "Dissolves in water", distractorA: "Grows into a tree", distractorB: "Turns into ice" },
  { domain: "Materials & Matter", icon: "⚙️", subject: "Steel Gear", factCore: "Metals like steel are strong and rigid, making them useful for bridges and bicycles.", correctAction: "Strong and rigid", distractorA: "Soft like sponge", distractorB: "Melts in sunlight" },

  // Community & Transport (10)
  { domain: "Community & Transport", icon: "🚐", subject: "Shared Trotro", factCore: "Shared buses and trotros carry many passengers together, reducing road traffic.", correctAction: "Carry many people together", distractorA: "Fly across oceans", distractorB: "Dig tunnels" },
  { domain: "Community & Transport", icon: "🚲", subject: "Pedal Bicycle", factCore: "Bicycles use wheels and pedals powered by your legs without burning fuel.", correctAction: "Leg power and pedals", distractorA: "Jet rockets", distractorB: "Steam boilers" },
  { domain: "Community & Transport", icon: "🚸", subject: "Zebra Crossing", factCore: "Always stop, look left and right, and cross with a trusted adult at safe crossings.", correctAction: "Stop, look, and hold an adult's hand", distractorA: "Run with eyes closed", distractorB: "Play ball in traffic" },
  { domain: "Community & Transport", icon: "👩🏽‍⚕️", subject: "Clinic Nurse", factCore: "Doctors and nurses help keep families healthy and care for people who feel unwell.", correctAction: "Care for health", distractorA: "Build skyscrapers", distractorB: "Fly cargo jets" },
  { domain: "Community & Transport", icon: "👩🏽‍🏫", subject: "School Teacher", factCore: "Teachers guide children to read, count, ask science questions, and work kindly together.", correctAction: "Guide learning", distractorA: "Steer cargo ships", distractorB: "Mine coal" },
  { domain: "Community & Transport", icon: "👩🏽‍🌾", subject: "Local Farmer", factCore: "Farmers plant, water, and harvest crops that feed towns and cities.", correctAction: "Grow food crops", distractorA: "Paint airplanes", distractorB: "Tune radios" },
  { domain: "Community & Transport", icon: "🚒", subject: "Firefighters", factCore: "Firefighters wear protective gear and use water hoses to put out dangerous fires.", correctAction: "Put out fires safely", distractorA: "Bake pastries", distractorB: "Sort mail" },
  { domain: "Community & Transport", icon: "🛶", subject: "Fishing Canoe", factCore: "Life jackets help keep people floating safely when travelling in canoes and boats.", correctAction: "Life jacket", distractorA: "Heavy backpack", distractorB: "Umbrella" },
  { domain: "Community & Transport", icon: "🚦", subject: "Traffic Light", factCore: "Red means stop, amber means get ready to stop, and green means go when safe.", correctAction: "Stop", distractorA: "Speed up", distractorB: "Turn off lights" },
  { domain: "Community & Transport", icon: "📬", subject: "Postal Worker", factCore: "Postal and delivery workers connect communities by bringing letters and parcels.", correctAction: "Deliver letters and parcels", distractorA: "Plant forests", distractorB: "Fix satellites" },

  // Earth & Conservation (10)
  { domain: "Earth & Conservation", icon: "♻️", subject: "Reuse & Recycle", factCore: "Reusing jars and recycling paper saves trees, water, and energy.", correctAction: "Saves resources and reduces waste", distractorA: "Creates more litter", distractorB: "Uses extra oil" },
  { domain: "Earth & Conservation", icon: "🌳", subject: "Planting Trees", factCore: "Planting trees gives shade, cleans the air, and provides homes for birds.", correctAction: "Shade, clean air, and bird homes", distractorA: "More dust storms", distractorB: "Dry riverbeds" },
  { domain: "Earth & Conservation", icon: "🗑️", subject: "Clean Playground", factCore: "Putting wrappers in a bin keeps playgrounds clean and protects animals from plastic.", correctAction: "Put litter in a bin", distractorA: "Drop plastic in drains", distractorB: "Hide trash in bushes" },
  { domain: "Earth & Conservation", icon: "🍂", subject: "Garden Compost", factCore: "Fruit peels and dry leaves break down into rich compost that feeds garden soil.", correctAction: "Rich compost for soil", distractorA: "Shiny glass", distractorB: "Hard plastic" },
  { domain: "Earth & Conservation", icon: "⛰️", subject: "Topsoil Layer", factCore: "Healthy topsoil holds nutrients that help crops and wildflowers grow.", correctAction: "Nutrients for plants", distractorA: "Battery acid", distractorB: "Salt brine" },
  { domain: "Earth & Conservation", icon: "🔋", subject: "Switch Off Lights", factCore: "Switching off lights when leaving a bright room saves electricity.", correctAction: "Turn off unused lights", distractorA: "Leave every bulb on", distractorB: "Open the fridge door" },
  { domain: "Earth & Conservation", icon: "🐢", subject: "Clean Beaches", factCore: "Keeping plastic out of rivers and beaches protects fish, crabs, and turtles.", correctAction: "Protects sea animals", distractorA: "Makes waves taller", distractorB: "Turns sand blue" },
  { domain: "Earth & Conservation", icon: "💨", subject: "Clean Air", factCore: "Walking short distances and planting green spaces helps keep town air fresher.", correctAction: "Trees and walking", distractorA: "Burning plastic", distractorB: "Idling trucks" },
  { domain: "Earth & Conservation", icon: "🐝", subject: "Pollinator Garden", factCore: "Planting native wildflowers welcomes bees and butterflies back to neighbourhoods.", correctAction: "Bees and butterflies", distractorA: "Snowstorms", distractorB: "Volcanoes" },
  { domain: "Earth & Conservation", icon: "🌍", subject: "Care for Earth", factCore: "Small daily habits—saving water, planting seeds, and sorting waste—help our planet.", correctAction: "Small caring habits every day", distractorA: "Wasting clean water", distractorB: "Cutting all trees" },
];

type Lens = {
  prefix: string;
  factLead: string;
  questionStem: (subject: string) => string;
  explainLead: (subject: string, answer: string) => string;
};

// 100 distinct inquiry lenses => 100 * 100 = 10,000 unique Discovery World items
const INQUIRY_LENSES: readonly Lens[] = Array.from({ length: 100 }, (_, i) => {
  const mode = i % 5;
  const band = Math.floor(i / 5) + 1;
  const labels = [
    "Field Note", "Wonder Lab", "Junior Explorer", "Ghana Nature Watch", "Science Detective",
    "Curious Mind", "Eco Club", "Morning Discovery", "Starlight Lab", "Earth Tracker",
    "Village Science", "Quick Quiz", "Deep Look", "Planet Helper", "Safety Spot",
    "Observation", "Classroom Fact", "Outdoor Trail", "Bright Spark", "Discovery Mission",
  ];
  const tag = labels[band - 1] ?? `Mission ${band}`;

  if (mode === 0) {
    return {
      prefix: `${tag} · Observe`,
      factLead: "Look closely:",
      questionStem: (s) => `[${tag}] What is true about ${s}?`,
      explainLead: (s, a) => `Great observation! For ${s}, the key idea is "${a}".`,
    };
  }
  if (mode === 1) {
    return {
      prefix: `${tag} · Explore`,
      factLead: "Science clue:",
      questionStem: (s) => `[${tag}] Which answer best matches ${s}?`,
      explainLead: (s, a) => `Well done! "${a}" matches what we learn from ${s}.`,
    };
  }
  if (mode === 2) {
    return {
      prefix: `${tag} · Check`,
      factLead: "Did you know?",
      questionStem: (s) => `[${tag}] Remember your ${s} discovery: pick the right match!`,
      explainLead: (s, a) => `Awesome! "${a}" is the right fact for ${s}.`,
    };
  }
  if (mode === 3) {
    return {
      prefix: `${tag} · Ask Why`,
      factLead: "Think like a scientist:",
      questionStem: (s) => `[${tag}] How does ${s} help or work in our world?`,
      explainLead: (s, a) => `Spot on! ${s} connects directly to "${a}".`,
    };
  }
  return {
    prefix: `${tag} · Challenge`,
    factLead: "Explorer briefing:",
    questionStem: (s) => `[${tag}] Pick the scientist-approved answer for ${s}:`,
    explainLead: (s, a) => `Scientist badge earned! ${s} → "${a}".`,
  };
});

export const TOTAL_DISCOVERY_ITEMS = SCIENCE_SEEDS.length * INQUIRY_LENSES.length; // 100 * 100 = 10,000

export function getDiscoveryExpeditionByIndex(index: number): DiscoveryExpedition {
  const safeIndex = ((index % TOTAL_DISCOVERY_ITEMS) + TOTAL_DISCOVERY_ITEMS) % TOTAL_DISCOVERY_ITEMS;
  const seed = SCIENCE_SEEDS[safeIndex % SCIENCE_SEEDS.length]!;
  const lens = INQUIRY_LENSES[Math.floor(safeIndex / SCIENCE_SEEDS.length)]!;

  // Rotate choice order deterministically based on index so answer isn't always first
  const shift = safeIndex % 3;
  const raw: [string, string, string] = [seed.correctAction, seed.distractorA, seed.distractorB];
  const choices: [string, string, string] = [
    raw[shift]!,
    raw[(shift + 1) % 3]!,
    raw[(shift + 2) % 3]!,
  ];

  return {
    id: `exp-${String(safeIndex + 1).padStart(5, "0")}`,
    number: safeIndex + 1,
    domain: seed.domain,
    icon: seed.icon,
    title: `${seed.subject} — ${lens.prefix}`,
    fact: `${lens.factLead} ${seed.factCore}`,
    question: {
      prompt: lens.questionStem(seed.subject),
      choices,
      answer: seed.correctAction,
      explanation: `${lens.explainLead(seed.subject, seed.correctAction)} ${seed.factCore}`,
    },
  };
}

export function getDiscoveryExpeditionById(id: string): DiscoveryExpedition | null {
  const match = /^exp-(\d{5})$/.exec(id);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isInteger(num) || num < 1 || num > TOTAL_DISCOVERY_ITEMS) return null;
  return getDiscoveryExpeditionByIndex(num - 1);
}

let cachedExpeditions: DiscoveryExpedition[] | null = null;

export function getAllDiscoveryExpeditions(): readonly DiscoveryExpedition[] {
  if (!cachedExpeditions) {
    cachedExpeditions = Array.from({ length: TOTAL_DISCOVERY_ITEMS }, (_, i) =>
      getDiscoveryExpeditionByIndex(i),
    );
  }
  return cachedExpeditions;
}

export function queryDiscoveryExpeditions(options: {
  domain?: DiscoveryDomain;
  search?: string;
  page?: number;
  pageSize?: number;
}): {
  items: DiscoveryExpedition[];
  total: number;
  totalPages: number;
  page: number;
} {
  const { domain = "All", search = "", page = 1, pageSize = 12 } = options;
  const term = search.trim().toLowerCase();
  const all = getAllDiscoveryExpeditions();

  const filtered = all.filter((item) => {
    if (domain !== "All" && item.domain !== domain) return false;
    if (
      term &&
      !item.title.toLowerCase().includes(term) &&
      !item.fact.toLowerCase().includes(term) &&
      !String(item.number).includes(term)
    ) {
      return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    totalPages,
    page: safePage,
  };
}
