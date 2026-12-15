// The built-in Christmas and Santa questions. The first option is always the right answer; the
// game shuffles them. They live in the Lambda, not the site, so the answers are not in the page.

export type BankQuestion = { category: string; prompt: string; options: string[]; fact?: string };

const SANTA = 'Santa Claus';
const TRADITIONS = 'Christmas traditions';
const MOVIES = 'Christmas movies';
const MUSIC = 'Christmas music';

export const TRIVIA: BankQuestion[] = [
  {
    category: SANTA,
    prompt: "What is Santa's postal code at Canada Post?",
    options: ['H0H 0H0', 'S4N T4A', 'N0R P0L', 'X0X 0X0'],
    fact: 'Letters sent there get a reply from Canada Post volunteers.',
  },
  {
    category: SANTA,
    prompt: 'How many reindeer pull the sleigh in the 1823 poem “’Twas the Night Before Christmas”?',
    options: ['Eight', 'Six', 'Nine', 'Twelve'],
    fact: 'Dasher, Dancer, Prancer, Vixen, Comet, Cupid, Donner and Blitzen.',
  },
  {
    category: SANTA,
    prompt: 'Rudolph the Red-Nosed Reindeer first appeared in 1939, in a booklet given away by which store?',
    options: ['Montgomery Ward', "Macy's", 'Sears', "Eaton's"],
    fact: 'Copywriter Robert L. May wrote the story. The song came ten years later.',
  },
  {
    category: SANTA,
    prompt: 'Santa Claus is based on Saint Nicholas, a bishop of Myra. Which modern country is Myra in?',
    options: ['Turkey', 'Greece', 'Italy', 'Finland'],
  },
  {
    category: SANTA,
    prompt: 'The name “Santa Claus” comes from “Sinterklaas”. Which language is that?',
    options: ['Dutch', 'German', 'Swedish', 'Finnish'],
  },
  {
    category: SANTA,
    prompt: "Which organization tracks Santa's flight every Christmas Eve?",
    options: ['NORAD', 'NASA', 'Canada Post', 'Environment Canada'],
    fact: 'It began in 1955, when a misprinted newspaper ad sent children’s calls to a military command centre.',
  },
  {
    category: SANTA,
    prompt: 'In the 1964 TV special “Rudolph the Red-Nosed Reindeer”, what does Hermey the elf want to be?',
    options: ['A dentist', 'A toymaker', 'A pilot', 'A chef'],
  },
  {
    category: SANTA,
    prompt: 'What is Santa Claus called in France?',
    options: ['Père Noël', 'Papá Noel', 'Babbo Natale', 'Weihnachtsmann'],
  },
  {
    category: SANTA,
    prompt: 'Santa Claus Village, which calls itself Santa’s official hometown, is in which Finnish city?',
    options: ['Rovaniemi', 'Helsinki', 'Tampere', 'Turku'],
  },
  {
    category: SANTA,
    prompt: 'Who plays Scott Calvin in the 1994 movie “The Santa Clause”?',
    options: ['Tim Allen', 'Robin Williams', 'Steve Martin', 'Chevy Chase'],
  },
  {
    category: SANTA,
    prompt: 'Which drink company’s ads, starting in 1931, helped make the jolly red-suited Santa famous?',
    options: ['Coca-Cola', 'Pepsi', 'Canada Dry', 'Ovaltine'],
    fact: 'Santa wore red before the ads, but Haddon Sundblom’s paintings fixed the look.',
  },
  {
    category: SANTA,
    prompt: 'In “Santa Claus Is Comin’ to Town”, what is Santa doing with his list?',
    options: ['Checking it twice', 'Reading it to the elves', 'Writing it in red', 'Hiding it from Mrs. Claus'],
  },
  {
    category: SANTA,
    prompt: 'The names Donner and Blitzen come from Dutch and German words for what?',
    options: ['Thunder and lightning', 'Snow and ice', 'Day and night', 'Wind and rain'],
  },

  {
    category: TRADITIONS,
    prompt: 'Which country is credited with starting the Christmas tree tradition?',
    options: ['Germany', 'Norway', 'England', 'Canada'],
  },
  {
    category: TRADITIONS,
    prompt: 'The poinsettia is native to which country?',
    options: ['Mexico', 'Brazil', 'Spain', 'India'],
  },
  {
    category: TRADITIONS,
    prompt: 'What colour are the berries on mistletoe?',
    options: ['White', 'Red', 'Blue', 'Black'],
  },
  {
    category: TRADITIONS,
    prompt: 'Every year Nova Scotia sends a giant Christmas tree to which US city, as thanks for its help after the 1917 Halifax Explosion?',
    options: ['Boston', 'New York', 'Washington', 'Chicago'],
  },
  {
    category: TRADITIONS,
    prompt: 'Which country has given London the Trafalgar Square Christmas tree every year since 1947?',
    options: ['Norway', 'Sweden', 'Canada', 'Finland'],
  },
  {
    category: TRADITIONS,
    prompt: 'In which country is a bucket of KFC a popular Christmas dinner?',
    options: ['Japan', 'Australia', 'Brazil', 'South Korea'],
  },
  {
    category: TRADITIONS,
    prompt: 'Tinsel was first made in Germany around 1610. What was it made of?',
    options: ['Real silver', 'Tin', 'Paper', 'Glass'],
  },
  {
    category: TRADITIONS,
    prompt: 'What is traditionally hidden inside a British Christmas pudding?',
    options: ['A coin', 'A candy cane', 'A walnut', 'A cinnamon stick'],
  },
  {
    category: TRADITIONS,
    prompt: 'Boxing Day falls on which date?',
    options: ['December 26', 'December 24', 'December 27', 'January 1'],
  },
  {
    category: TRADITIONS,
    prompt: 'The first commercial Christmas card was sent in 1843. In which country?',
    options: ['England', 'United States', 'Germany', 'France'],
  },
  {
    category: TRADITIONS,
    prompt: 'In “The Twelve Days of Christmas”, how many gifts are given in total?',
    options: ['364', '78', '144', '12'],
    fact: 'One for every day of the year except Christmas.',
  },
  {
    category: TRADITIONS,
    prompt: 'In “The Twelve Days of Christmas”, what is given on the seventh day?',
    options: ['Seven swans a-swimming', 'Seven geese a-laying', 'Seven maids a-milking', 'Seven lords a-leaping'],
  },
  {
    category: TRADITIONS,
    prompt: 'According to the song, what did Frosty the Snowman have for a nose?',
    options: ['A button', 'A carrot', 'A lump of coal', 'A cherry'],
    fact: '“With a corncob pipe and a button nose, and two eyes made out of coal.”',
  },

  {
    category: MOVIES,
    prompt: 'In “Home Alone”, where is Kevin’s family flying for Christmas?',
    options: ['Paris', 'London', 'Rome', 'Florida'],
  },
  {
    category: MOVIES,
    prompt: 'In “Home Alone 2”, which New York hotel does Kevin check into?',
    options: ['The Plaza', 'The Waldorf Astoria', 'The Ritz-Carlton', 'The St. Regis'],
  },
  {
    category: MOVIES,
    prompt: 'In “Elf”, Buddy says elves stick to four main food groups: candy, candy canes, candy corns and what?',
    options: ['Syrup', 'Chocolate', 'Gingerbread', 'Marshmallows'],
  },
  {
    category: MOVIES,
    prompt: 'In “Elf”, which city does Buddy travel to in search of his father?',
    options: ['New York', 'Chicago', 'Boston', 'Toronto'],
  },
  {
    category: MOVIES,
    prompt: 'What is the name of the Grinch’s dog?',
    options: ['Max', 'Rex', 'Sam', 'Lou'],
  },
  {
    category: MOVIES,
    prompt: 'In “A Christmas Carol”, how many ghosts visit Scrooge?',
    options: ['Four', 'Three', 'Two', 'Five'],
    fact: 'Jacob Marley first, then the ghosts of Christmas Past, Present and Yet to Come.',
  },
  {
    category: MOVIES,
    prompt: 'In “A Christmas Story”, what does Ralphie want for Christmas?',
    options: ['A Red Ryder BB gun', 'A train set', 'A bicycle', 'A puppy'],
  },
  {
    category: MOVIES,
    prompt: 'Which movie has the line “Every time a bell rings, an angel gets his wings”?',
    options: ['It’s a Wonderful Life', 'Miracle on 34th Street', 'White Christmas', 'The Polar Express'],
  },
  {
    category: MOVIES,
    prompt: 'In “Christmas Vacation”, what does Clark Griswold get instead of his Christmas bonus?',
    options: ['A Jelly of the Month Club membership', 'A fruitcake', 'A gift card', 'A frozen turkey'],
  },
  {
    category: MOVIES,
    prompt: 'In “Die Hard”, the office Christmas party is held in which building?',
    options: ['Nakatomi Plaza', 'Gruber Tower', 'Empire Center', 'Pacific Heights Tower'],
  },
  {
    category: MOVIES,
    prompt: 'In “The Polar Express”, what does the boy choose as the first gift of Christmas?',
    options: ['A bell from Santa’s sleigh', 'A toy train', 'A golden ticket', 'A snow globe'],
  },

  {
    category: MUSIC,
    prompt: 'What is the best-selling Christmas single of all time?',
    options: ['“White Christmas” by Bing Crosby', '“All I Want for Christmas Is You”', '“Last Christmas”', '“Do They Know It’s Christmas?”'],
  },
  {
    category: MUSIC,
    prompt: 'Mariah Carey’s “All I Want for Christmas Is You” came out in which year?',
    options: ['1994', '1989', '1999', '2001'],
  },
  {
    category: MUSIC,
    prompt: 'Which duo released “Last Christmas” in 1984?',
    options: ['Wham!', 'Eurythmics', 'Hall & Oates', 'Tears for Fears'],
  },
  {
    category: MUSIC,
    prompt: 'In 1965, which song did the Gemini 6 astronauts make the first one played in space?',
    options: ['Jingle Bells', 'Silent Night', 'White Christmas', 'Deck the Halls'],
    fact: 'They had smuggled a harmonica and sleigh bells aboard.',
  },
  {
    category: MUSIC,
    prompt: 'Which Canadian singer’s 2011 album “Christmas” returns to the charts every December?',
    options: ['Michael Bublé', 'Shania Twain', 'Céline Dion', 'Bryan Adams'],
  },
  {
    category: MUSIC,
    prompt: 'Who composed the music for “The Nutcracker”?',
    options: ['Tchaikovsky', 'Mozart', 'Beethoven', 'Vivaldi'],
  },
  {
    category: MUSIC,
    prompt: 'Who wrote and first recorded “Feliz Navidad”?',
    options: ['José Feliciano', 'Julio Iglesias', 'Ricky Martin', 'Gloria Estefan'],
  },
  {
    category: MUSIC,
    prompt: '“A Charlie Brown Christmas” first aired in which decade?',
    options: ['1960s', '1950s', '1970s', '1980s'],
  },
  {
    category: MUSIC,
    prompt: 'Which song begins “Chestnuts roasting on an open fire”?',
    options: ['The Christmas Song', 'Winter Wonderland', 'Let It Snow', 'White Christmas'],
  },
  {
    category: MUSIC,
    prompt: 'Which Beatle released “Wonderful Christmastime”?',
    options: ['Paul McCartney', 'John Lennon', 'George Harrison', 'Ringo Starr'],
  },
];
