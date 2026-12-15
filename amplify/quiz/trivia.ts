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
    category: SANTA,
    prompt: 'In “’Twas the Night Before Christmas”, what danced in the children’s heads as they slept?',
    options: ['Visions of sugar plums', 'Candy canes', 'Gingerbread men', 'Toy soldiers'],
  },
  {
    category: SANTA,
    prompt: 'What does Santa traditionally leave for children on the naughty list?',
    options: ['A lump of coal', 'An onion', 'An empty box', 'A single sock'],
  },
  {
    category: SANTA,
    prompt: 'In which country do children put out a shoe for Sinterklaas on the evening of December 5?',
    options: ['The Netherlands', 'Norway', 'Italy', 'Ireland'],
  },
  {
    category: SANTA,
    prompt: 'In Britain, what do children traditionally leave out for Father Christmas?',
    options: ['A mince pie', 'A bowl of porridge', 'A slice of fruitcake', 'A cup of tea'],
  },
  {
    category: SANTA,
    prompt: 'Which of Santa’s reindeer shares its name with the Roman god of love?',
    options: ['Cupid', 'Comet', 'Vixen', 'Dasher'],
  },
  {
    category: SANTA,
    prompt: 'In the song, what did the other reindeer never let poor Rudolph do?',
    options: ['Join in any reindeer games', 'Pull the sleigh', 'Eat with the herd', 'Fly at night'],
  },
  {
    category: SANTA,
    prompt: 'Which singing cowboy made “Rudolph the Red-Nosed Reindeer” a hit record in 1949?',
    options: ['Gene Autry', 'Roy Rogers', 'Bing Crosby', 'Burl Ives'],
  },
  {
    category: SANTA,
    prompt: 'In “I Saw Mommy Kissing Santa Claus”, where did the kiss happen?',
    options: ['Underneath the mistletoe', 'By the chimney', 'On the staircase', 'In the kitchen'],
  },
  {
    category: SANTA,
    prompt: 'In “’Twas the Night Before Christmas”, how does St. Nicholas leave the house?',
    options: ['Up the chimney', 'Through the front door', 'Out the window', 'He vanishes in a puff of smoke'],
  },
  {
    category: SANTA,
    prompt: '“Yes, Virginia, there is a Santa Claus” was printed in 1897 by which New York newspaper?',
    options: ['The Sun', 'The New York Times', 'The Herald', 'The Tribune'],
    fact: 'It answered a letter from eight-year-old Virginia O’Hanlon.',
  },
  {
    category: SANTA,
    prompt: 'Reindeer are the only deer in which the females also grow what?',
    options: ['Antlers', 'Beards', 'White tails', 'Tusks'],
  },
  {
    category: SANTA,
    prompt: 'What are wild reindeer called in North America?',
    options: ['Caribou', 'Elk', 'Moose', 'Wapiti'],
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
    category: TRADITIONS,
    prompt: 'A British Christmas cracker holds a paper hat, a small gift and what else?',
    options: ['A joke', 'A candle', 'A coin', 'A whistle'],
  },
  {
    category: TRADITIONS,
    prompt: 'In Mexico, what do children break open at the Christmas parties called posadas?',
    options: ['A piñata', 'A snow globe', 'A clay pot of coins', 'A gingerbread house'],
  },
  {
    category: TRADITIONS,
    prompt: 'What is the tall Italian Christmas bread with candied fruit called?',
    options: ['Panettone', 'Stollen', 'Biscotti', 'Focaccia'],
  },
  {
    category: TRADITIONS,
    prompt: 'The French Christmas dessert “bûche de Noël” is made to look like what?',
    options: ['A log', 'A star', 'A tree', 'A bell'],
  },
  {
    category: TRADITIONS,
    prompt: 'Many Orthodox churches celebrate Christmas on which date?',
    options: ['January 7', 'January 1', 'December 31', 'January 14'],
  },
  {
    category: TRADITIONS,
    prompt: 'How do you say “Merry Christmas” in French?',
    options: ['Joyeux Noël', 'Buon Natale', 'Frohe Weihnachten', 'God Jul'],
  },
  {
    category: TRADITIONS,
    prompt: '“Mele Kalikimaka” means “Merry Christmas” in which language?',
    options: ['Hawaiian', 'Maori', 'Tagalog', 'Samoan'],
  },
  {
    category: TRADITIONS,
    prompt: 'Each Christmas the Swedish town of Gävle builds a giant straw figure of which animal?',
    options: ['A goat', 'A reindeer', 'A horse', 'A pig'],
    fact: 'It has been burned down by vandals many times.',
  },
  {
    category: TRADITIONS,
    prompt: 'Tourtière, a Christmas Eve favourite in Quebec, is what kind of dish?',
    options: ['A meat pie', 'A sugar pie', 'A pea soup', 'A fruitcake'],
  },
  {
    category: TRADITIONS,
    prompt: 'In Victorian England, which bird was the usual Christmas dinner before turkey took over?',
    options: ['Goose', 'Duck', 'Pheasant', 'Chicken'],
  },
  {
    category: TRADITIONS,
    prompt: 'Which German city is famous for its Christkindlesmarkt, one of the oldest Christmas markets?',
    options: ['Nuremberg', 'Munich', 'Berlin', 'Hamburg'],
  },
  {
    category: TRADITIONS,
    prompt: 'In Iceland, how many mischievous Yule Lads visit children in the days before Christmas?',
    options: ['13', '3', '7', '24'],
  },
  {
    category: TRADITIONS,
    prompt: 'In the Philippines, Christmas songs and decorations famously start in which month?',
    options: ['September', 'October', 'November', 'December'],
  },
  {
    category: TRADITIONS,
    prompt: 'Who put the first electric lights on a Christmas tree, in 1882?',
    options: ['Edward Johnson', 'Thomas Edison', 'Nikola Tesla', 'Alexander Graham Bell'],
    fact: 'He was a business partner of Thomas Edison.',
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
    category: MOVIES,
    prompt: 'In “Elf”, Buddy’s father works in which New York landmark?',
    options: ['The Empire State Building', 'The Chrysler Building', 'Rockefeller Center', 'Grand Central Terminal'],
  },
  {
    category: MOVIES,
    prompt: 'In “How the Grinch Stole Christmas!”, which little Who catches the Grinch taking the tree?',
    options: ['Cindy Lou Who', 'Betty Lou Who', 'Martha May Who', 'Lola Lou Who'],
  },
  {
    category: MOVIES,
    prompt: 'Who played the Grinch in the 2000 live-action movie?',
    options: ['Jim Carrey', 'Mike Myers', 'Robin Williams', 'Eddie Murphy'],
  },
  {
    category: MOVIES,
    prompt: 'In “Home Alone”, what do the two burglars call themselves?',
    options: ['The Wet Bandits', 'The Sticky Bandits', 'The Night Crawlers', 'The Chimney Sweeps'],
  },
  {
    category: MOVIES,
    prompt: 'In “It’s a Wonderful Life”, what is the name of George Bailey’s guardian angel?',
    options: ['Clarence', 'Gabriel', 'Henry', 'Joseph'],
  },
  {
    category: MOVIES,
    prompt: 'In “It’s a Wonderful Life”, what is George Bailey’s home town called?',
    options: ['Bedford Falls', 'Pottersville', 'Springfield', 'Hill Valley'],
  },
  {
    category: MOVIES,
    prompt: 'In “Love Actually”, who plays the Prime Minister?',
    options: ['Hugh Grant', 'Colin Firth', 'Liam Neeson', 'Alan Rickman'],
  },
  {
    category: MOVIES,
    prompt: 'In “The Nightmare Before Christmas”, who is the Pumpkin King of Halloween Town?',
    options: ['Jack Skellington', 'Oogie Boogie', 'Beetlejuice', 'The Headless Horseman'],
  },
  {
    category: MOVIES,
    prompt: 'In “The Muppet Christmas Carol”, who plays Ebenezer Scrooge?',
    options: ['Michael Caine', 'Patrick Stewart', 'Bill Murray', 'Jim Carrey'],
  },
  {
    category: MOVIES,
    prompt: 'In “The Polar Express”, which actor is the train’s conductor?',
    options: ['Tom Hanks', 'Tim Allen', 'Robin Williams', 'Jim Carrey'],
  },
  {
    category: MOVIES,
    prompt: 'In “Christmas Vacation”, who turns up uninvited in an RV?',
    options: ['Cousin Eddie', 'Cousin Vinny', 'Uncle Buck', 'Cousin Oliver'],
  },
  {
    category: MOVIES,
    prompt: 'In “A Christmas Story”, the lamp Ralphie’s father wins is shaped like what?',
    options: ['A woman’s leg', 'A reindeer', 'A bowling pin', 'A flamingo'],
  },
  {
    category: MOVIES,
    prompt: 'In “Jingle All the Way”, which sold-out toy is Arnold Schwarzenegger hunting for?',
    options: ['Turbo-Man', 'Buzz Lightyear', 'Tickle Me Elmo', 'Captain Cosmos'],
  },
  {
    category: MOVIES,
    prompt: 'In “Miracle on 34th Street”, which department store does Kris Kringle work for?',
    options: ['Macy’s', 'Gimbels', 'Sears', 'Bloomingdale’s'],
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
  {
    category: MUSIC,
    prompt: 'Which plant completes the carol title “The Holly and the …”?',
    options: ['Ivy', 'Mistletoe', 'Pine', 'Fir'],
  },
  {
    category: MUSIC,
    prompt: 'Which song has the line “Later on, we’ll conspire, as we dream by the fire”?',
    options: ['Winter Wonderland', 'Let It Snow', 'Sleigh Ride', 'Silver Bells'],
  },
  {
    category: MUSIC,
    prompt: 'Who recorded “Rockin’ Around the Christmas Tree” in 1958, at the age of 13?',
    options: ['Brenda Lee', 'Connie Francis', 'Patsy Cline', 'Dolly Parton'],
  },
  {
    category: MUSIC,
    prompt: 'Which band recorded “Fairytale of New York” with Kirsty MacColl?',
    options: ['The Pogues', 'The Dubliners', 'U2', 'The Cranberries'],
  },
  {
    category: MUSIC,
    prompt: 'Band Aid’s 1984 single “Do They Know It’s Christmas?” raised money for famine relief in which country?',
    options: ['Ethiopia', 'Sudan', 'Somalia', 'Kenya'],
  },
  {
    category: MUSIC,
    prompt: 'Who had a hit with “Jingle Bell Rock” in 1957?',
    options: ['Bobby Helms', 'Chuck Berry', 'Bill Haley', 'Buddy Holly'],
  },
  {
    category: MUSIC,
    prompt: 'Whose 1957 Christmas album made “Blue Christmas” famous?',
    options: ['Elvis Presley', 'Johnny Cash', 'Frank Sinatra', 'Dean Martin'],
  },
  {
    category: MUSIC,
    prompt: 'Which song opens with the words “So this is Christmas”?',
    options: ['Happy Xmas (War Is Over)', 'Merry Xmas Everybody', 'Do They Know It’s Christmas?', 'Step Into Christmas'],
  },
  {
    category: MUSIC,
    prompt: '“Silent Night” was first performed in 1818 in which country?',
    options: ['Austria', 'Germany', 'Switzerland', 'England'],
  },
  {
    category: MUSIC,
    prompt: 'In “The Little Drummer Boy”, what sound does the drum make?',
    options: ['Pa rum pum pum pum', 'Rat-a-tat-tat', 'Fa la la la la', 'Ding dong ding'],
  },
  {
    category: MUSIC,
    prompt: 'Who first recorded “Santa Baby”, in 1953?',
    options: ['Eartha Kitt', 'Marilyn Monroe', 'Madonna', 'Ella Fitzgerald'],
  },
  {
    category: MUSIC,
    prompt: 'Which song did Judy Garland introduce in the 1944 film “Meet Me in St. Louis”?',
    options: ['Have Yourself a Merry Little Christmas', 'White Christmas', 'Silver Bells', 'I’ll Be Home for Christmas'],
  },
  {
    category: MUSIC,
    prompt: 'Who wrote the song “White Christmas”?',
    options: ['Irving Berlin', 'Cole Porter', 'George Gershwin', 'Bing Crosby'],
  },
];
