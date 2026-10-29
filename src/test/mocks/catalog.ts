/**
 * Demo catalog used by MSW in tests and in demo mode (no TMDB key).
 * Real titles keep their real TMDB ids so collections and the library line
 * up with production; filler titles are generated deterministically.
 * Images are left null on purpose: the UI renders designed placeholders.
 */

export interface MockTitle {
  id: number
  mediaType: 'movie' | 'tv'
  title: string
  date: string
  genres: number[]
  runtime: number
  rating: number
  votes: number
  popularity: number
  overview: string
  tagline?: string
  poster?: string | null
  backdrop?: string | null
  cast?: string[]
  maker?: string
  seasons?: number
  youtube?: string
}

const thumb = (id: string) => `https://archive.org/services/img/${id}`

type Row = [number, string, string, number[], number, number, number, string, string[]?]

// [id, title, date, genres, runtime, rating, votes, overview, cast?]
const MOVIES: Row[] = [
  [27205, 'Inception', '2010-07-16', [28, 878, 12], 148, 8.4, 36000, 'A thief who steals secrets from dreams is offered one last job: planting an idea instead of taking one.', ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page', 'Tom Hardy']],
  [157336, 'Interstellar', '2014-11-07', [12, 18, 878], 169, 8.4, 34000, 'With Earth failing, a pilot leads a team through a wormhole in search of a new home for humanity.', ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain', 'Michael Caine']],
  [155, 'The Dark Knight', '2008-07-18', [18, 28, 80, 53], 152, 8.5, 32000, 'Batman faces the Joker, a criminal mastermind who wants to watch Gotham burn.', ['Christian Bale', 'Heath Ledger', 'Aaron Eckhart', 'Gary Oldman']],
  [278, 'The Shawshank Redemption', '1994-09-23', [18, 80], 142, 8.7, 27000, 'Two imprisoned men form an unlikely friendship over decades, finding hope where there should be none.', ['Tim Robbins', 'Morgan Freeman']],
  [238, 'The Godfather', '1972-03-14', [18, 80], 175, 8.7, 20000, 'The aging head of a crime dynasty hands control of his empire to his reluctant youngest son.', ['Marlon Brando', 'Al Pacino', 'James Caan', 'Diane Keaton']],
  [680, 'Pulp Fiction', '1994-09-10', [53, 80], 154, 8.5, 28000, 'Hitmen, a boxer and a gangster’s wife cross paths in four tales of violence and redemption.', ['John Travolta', 'Samuel L. Jackson', 'Uma Thurman', 'Bruce Willis']],
  [550, 'Fight Club', '1999-10-15', [18], 139, 8.4, 29000, 'An insomniac office worker and a soap salesman build an underground club with dangerous ambitions.', ['Brad Pitt', 'Edward Norton', 'Helena Bonham Carter']],
  [13, 'Forrest Gump', '1994-06-23', [35, 18, 10749], 142, 8.5, 27000, 'A kind-hearted man drifts through decades of American history while waiting for the love of his life.', ['Tom Hanks', 'Robin Wright', 'Gary Sinise']],
  [603, 'The Matrix', '1999-03-31', [28, 878], 136, 8.2, 25000, 'A hacker learns that his reality is a simulation and joins the rebellion against its machine makers.', ['Keanu Reeves', 'Laurence Fishburne', 'Carrie-Anne Moss']],
  [129, 'Spirited Away', '2001-07-20', [16, 10751, 14], 125, 8.5, 16000, 'A girl trapped in a world of spirits must work in a bathhouse to free her parents.'],
  [8392, 'My Neighbor Totoro', '1988-04-16', [14, 16, 10751], 86, 8.1, 8000, 'Two sisters move to the countryside and befriend the gentle forest spirits living nearby.'],
  [4935, "Howl's Moving Castle", '2004-11-19', [14, 16, 12], 119, 8.4, 9800, 'A young woman cursed with old age seeks help from a vain wizard and his walking castle.'],
  [496243, 'Parasite', '2019-05-30', [35, 53, 18], 133, 8.5, 18000, 'A struggling family schemes its way into the employ of a wealthy household, until a secret surfaces.', ['Song Kang-ho', 'Lee Sun-kyun', 'Cho Yeo-jeong']],
  [862, 'Toy Story', '1995-10-30', [16, 12, 10751, 35], 81, 8.0, 18000, 'A cowboy doll feels threatened when a flashy space ranger becomes his owner’s new favourite toy.', ['Tom Hanks', 'Tim Allen']],
  [14160, 'Up', '2009-05-28', [16, 35, 10751, 12], 96, 8.0, 20000, 'A widower ties thousands of balloons to his house and flies to South America, with a stowaway scout.'],
  [150540, 'Inside Out', '2015-06-17', [16, 10751, 12, 18, 35], 95, 7.9, 22000, 'Joy, Sadness and the other emotions inside a girl’s mind struggle through her move to a new city.'],
  [354912, 'Coco', '2017-10-27', [10751, 16, 14, 10402], 105, 8.2, 19000, 'A boy who dreams of music crosses into the Land of the Dead to uncover his family’s history.'],
  [10681, 'WALL·E', '2008-06-22', [16, 10751, 878], 98, 8.1, 19000, 'A lonely trash-compacting robot on an abandoned Earth falls for a sleek probe sent from space.'],
  [372058, 'Your Name.', '2016-08-26', [16, 10749, 18], 106, 8.5, 11000, 'Two teenagers who have never met discover they are swapping bodies, and race to find each other.'],
  [244786, 'Whiplash', '2014-10-10', [18, 10402], 107, 8.4, 15000, 'A young drummer is pushed to the edge by a brutal conservatory instructor.', ['Miles Teller', 'J.K. Simmons']],
  [313369, 'La La Land', '2016-12-01', [35, 18, 10749, 10402], 129, 7.9, 16000, 'A jazz pianist and an aspiring actress fall in love while chasing their dreams in Los Angeles.', ['Ryan Gosling', 'Emma Stone']],
  [76341, 'Mad Max: Fury Road', '2015-05-13', [28, 12, 878], 121, 7.6, 22000, 'In a desert wasteland, a drifter and a rebel commander flee a tyrant across a war-torn road.', ['Tom Hardy', 'Charlize Theron', 'Nicholas Hoult']],
  [329865, 'Arrival', '2016-11-10', [18, 878, 9648], 116, 7.6, 17000, 'A linguist races to understand the language of alien visitors before tensions spark a war.', ['Amy Adams', 'Jeremy Renner', 'Forest Whitaker']],
  [152601, 'Her', '2013-12-18', [10749, 878, 18], 126, 7.8, 14000, 'A lonely writer develops a relationship with an intelligent operating system.'],
  [194, 'Amélie', '2001-04-25', [35, 10749], 122, 7.9, 11000, 'A shy Parisian waitress decides to quietly change the lives of the people around her.'],
  [120467, 'The Grand Budapest Hotel', '2014-02-26', [35, 18], 100, 8.0, 15000, 'A legendary concierge and his lobby boy are swept into a caper over a priceless painting.', ['Ralph Fiennes', 'Tony Revolori', 'Saoirse Ronan']],
  [419430, 'Get Out', '2017-02-24', [9648, 53, 27], 104, 7.6, 17000, 'A young man’s visit to his girlfriend’s family takes a deeply unsettling turn.'],
  [546554, 'Knives Out', '2019-11-27', [35, 80, 9648], 131, 7.8, 13000, 'A famous crime novelist dies after his birthday party, and a curious detective suspects everyone.', ['Daniel Craig', 'Ana de Armas', 'Chris Evans']],
  [545611, 'Everything Everywhere All at Once', '2022-03-24', [28, 12, 878], 140, 7.8, 7000, 'A laundromat owner is pulled into a multiverse-spanning battle that only she can win.', ['Michelle Yeoh', 'Ke Huy Quan', 'Stephanie Hsu']],
  [438631, 'Dune', '2021-09-15', [878, 12], 155, 7.8, 13000, 'A gifted young heir travels to the most dangerous planet in the universe to secure his family’s future.', ['Timothée Chalamet', 'Rebecca Ferguson', 'Zendaya']],
  [872585, 'Oppenheimer', '2023-07-19', [18, 36], 181, 8.1, 9000, 'The story of the physicist who led the project that built the first atomic bomb.', ['Cillian Murphy', 'Emily Blunt', 'Robert Downey Jr.']],
  [346648, 'Paddington 2', '2017-11-09', [12, 35, 10751], 103, 7.6, 3000, 'Paddington takes odd jobs to buy a gift for his aunt, until the gift is stolen and he is framed.'],
  [2493, 'The Princess Bride', '1987-09-25', [12, 10751, 14, 35, 10749], 98, 7.7, 5000, 'A farmhand turned pirate fights giants, swordsmen and a scheming prince to rescue his true love.'],
  [105, 'Back to the Future', '1985-07-03', [12, 35, 878], 116, 8.3, 19000, 'A teenager is accidentally sent thirty years into the past in a time-travelling car.', ['Michael J. Fox', 'Christopher Lloyd']],
  [329, 'Jurassic Park', '1993-06-11', [12, 878], 127, 7.9, 16000, 'A theme park of cloned dinosaurs suffers a catastrophic power failure during a preview tour.'],
  [348, 'Alien', '1979-05-25', [27, 878], 117, 8.2, 14000, 'The crew of a commercial spaceship encounters a deadly lifeform after answering a distress call.'],
  [78, 'Blade Runner', '1982-06-25', [878, 18, 53], 117, 7.9, 13000, 'A blade runner must hunt down four synthetic humans who have returned to Earth.'],
  [77, 'Memento', '2000-10-11', [9648, 53], 113, 8.2, 14000, 'A man who cannot form new memories hunts his wife’s killer using notes, photos and tattoos.'],
  [38, 'Eternal Sunshine of the Spotless Mind', '2004-03-19', [878, 18, 10749], 108, 8.1, 14000, 'After a painful breakup, a man undergoes a procedure to erase his ex from his memory.'],
  [153, 'Lost in Translation', '2003-08-31', [18, 35, 10749], 102, 7.4, 8000, 'A fading movie star and a young woman form an unexpected bond in Tokyo.'],
  [76, 'Before Sunrise', '1995-01-27', [18, 10749], 101, 7.9, 4000, 'Two strangers meet on a train and spend one night walking and talking through Vienna.'],
  [807, 'Se7en', '1995-09-22', [80, 9648, 53], 127, 8.4, 20000, 'Two detectives hunt a serial killer who uses the seven deadly sins as his motives.'],
  [8587, 'The Lion King', '1994-06-24', [10751, 16, 18], 89, 8.3, 17000, 'A young lion prince flees his kingdom after his father’s death, and must return to reclaim it.'],
  [12, 'Finding Nemo', '2003-05-30', [16, 10751], 100, 7.8, 18000, 'A timid clownfish crosses the ocean to find his son, with a forgetful fish as his guide.'],
  [2062, 'Ratatouille', '2007-06-22', [16, 35, 10751, 14], 111, 7.8, 16000, 'A rat with a gift for cooking teams up with a young kitchen worker in a famous Paris restaurant.'],
  [146233, 'Prisoners', '2013-09-19', [18, 53, 80], 153, 8.1, 11000, 'When his daughter goes missing, a desperate father takes the law into his own hands.'],
  [210577, 'Gone Girl', '2014-10-01', [9648, 53, 18], 149, 7.9, 18000, 'On his fifth wedding anniversary, a man becomes the prime suspect in his wife’s disappearance.'],
  [37799, 'The Social Network', '2010-10-01', [18], 121, 7.4, 12000, 'The founding of a social network leaves its creator with billions, and a trail of lawsuits.'],
  [37165, 'The Truman Show', '1998-06-04', [35, 18], 103, 8.1, 18000, 'An insurance salesman slowly discovers that his entire life is a reality TV show.'],
  [137, 'Groundhog Day', '1993-02-11', [14, 35, 10749], 101, 7.6, 7000, 'A cynical weatherman finds himself reliving the same small-town day again and again.'],
  [509, 'Notting Hill', '1999-05-13', [10749, 35, 18], 124, 7.2, 6000, 'A London bookshop owner falls for the most famous film star in the world.'],
  [639, 'When Harry Met Sally...', '1989-07-12', [35, 10749, 18], 96, 7.4, 4000, 'Over twelve years of chance meetings, two friends wonder if men and women can just be friends.'],
  [4348, 'Pride & Prejudice', '2005-09-16', [18, 10749], 129, 7.9, 8000, 'Sparks fly when the spirited Elizabeth Bennet meets the proud Mr Darcy.'],
  [122906, 'About Time', '2013-08-16', [18, 10749, 14], 123, 7.9, 8000, 'A young man learns he can travel back in time and tries to use it to win the woman he loves.'],
  [14337, 'Primer', '2004-10-08', [878, 18, 53], 77, 6.9, 2000, 'Four engineers in a garage accidentally invent a device with a dangerous side effect: time travel.'],
  [45612, 'Source Code', '2011-03-30', [53, 878, 9648], 93, 7.3, 8000, 'A soldier relives the last eight minutes of a doomed commuter train to find the bomber.'],
  [137113, 'Edge of Tomorrow', '2014-05-27', [28, 878], 113, 7.6, 13000, 'An officer caught in a time loop relives the same alien battle every time he dies.'],
  [577922, 'Tenet', '2020-08-22', [28, 53, 878], 150, 7.2, 10000, 'An agent learns to manipulate the flow of time to prevent an attack from the future.'],
  [11324, 'Shutter Island', '2010-02-14', [18, 53, 9648], 138, 8.2, 22000, 'A US marshal investigates the disappearance of a patient from a remote psychiatric hospital.'],
  [206487, 'Predestination', '2014-08-28', [878, 53], 97, 7.4, 5000, 'A temporal agent pursues a criminal who has eluded law enforcement across time.'],
  [220289, 'Coherence', '2013-09-19', [878, 53, 9648], 89, 7.0, 2500, 'Strange things happen at a dinner party on the night an astronomical anomaly passes overhead.'],
  [264660, 'Ex Machina', '2015-01-21', [18, 878], 108, 7.6, 13000, 'A programmer is invited to evaluate the human qualities of a breathtaking humanoid AI.'],
  [1949, 'Zodiac', '2007-03-02', [80, 18, 9648, 53], 157, 7.5, 10000, 'A cartoonist becomes obsessed with tracking down the Zodiac killer.'],
  [455207, 'Crazy Rich Asians', '2018-08-15', [35, 18, 10749], 120, 6.8, 6000, 'A New Yorker travels to Singapore to meet her boyfriend’s family, only to learn they are very rich.'],
  [346698, 'Barbie', '2023-07-19', [35, 12], 114, 7.0, 9000, 'Barbie leaves the perfect world of Barbie Land for the real one, and finds it is complicated.'],
  [11036, 'The Notebook', '2004-06-25', [10749, 18], 123, 7.9, 11000, 'An elderly man reads a love story from an old notebook to a woman in a care home.'],
]

const LIBRARY: MockTitle[] = [
  { id: 10378, mediaType: 'movie', title: 'Big Buck Bunny', date: '2008-05-30', genres: [16, 35, 10751], runtime: 10, rating: 6.4, votes: 1500, popularity: 160, overview: 'A giant rabbit with a heart bigger than himself takes comic revenge on three bullying rodents.', poster: thumb('BigBuckBunny_124'), backdrop: thumb('BigBuckBunny_124'), youtube: 'aqz-KE-bpKQ', maker: 'Sacha Goedegebure' },
  { id: 45745, mediaType: 'movie', title: 'Sintel', date: '2010-09-27', genres: [16, 14, 12], runtime: 15, rating: 7.1, votes: 1300, popularity: 150, overview: 'A lonely young woman searches the world for the baby dragon she once rescued and raised.', poster: thumb('Sintel'), backdrop: thumb('Sintel'), youtube: 'eRsGyueVLvQ', maker: 'Colin Levy', cast: ['Halina Reijn', 'Thom Hoffman'] },
  { id: 133701, mediaType: 'movie', title: 'Tears of Steel', date: '2012-09-26', genres: [878, 28], runtime: 12, rating: 5.9, votes: 600, popularity: 120, overview: 'In a future Amsterdam, a group of warriors and scientists try to save the world from destructive robots.', youtube: 'R6MlUcmOul8', maker: 'Ian Hubert', cast: ['Derek de Lint', 'Sergio Hasselbaink', 'Vanja Rukavina'] },
  { id: 9761, mediaType: 'movie', title: 'Elephants Dream', date: '2006-03-24', genres: [16, 878], runtime: 11, rating: 5.8, votes: 400, popularity: 95, overview: 'Two men explore a vast, surreal machine world, and disagree completely about what it means.', poster: thumb('ElephantsDream'), backdrop: thumb('ElephantsDream'), maker: 'Bassam Kurdali', cast: ['Tygo Gernandt', 'Cas Jansen'] },
  { id: 358332, mediaType: 'movie', title: 'Cosmos Laundromat', date: '2015-08-10', genres: [16, 14], runtime: 12, rating: 7.0, votes: 400, popularity: 110, overview: 'On a desolate island, a despairing sheep meets a mysterious salesman who offers him a life-changing gift.', poster: thumb('CosmosLaundromatFirstCycle'), backdrop: thumb('CosmosLaundromatFirstCycle'), maker: 'Mathieu Auvray' },
  { id: 253774, mediaType: 'movie', title: 'Caminandes: Gran Dillama', date: '2013-11-22', genres: [16, 35, 10751], runtime: 3, rating: 6.9, votes: 120, popularity: 60, overview: 'Koro the llama is still hungry, and the grass beyond the electric fence still looks greener.', poster: thumb('Caminandes2GranDillama'), backdrop: thumb('Caminandes2GranDillama'), maker: 'Pablo Vazquez' },
  { id: 406956, mediaType: 'movie', title: 'Caminandes: Llamigos', date: '2016-01-26', genres: [16, 35, 10751], runtime: 3, rating: 7.2, votes: 140, popularity: 62, overview: 'In the winter of Patagonia, Koro meets Oti, a pesky penguin, and both want the last berries.', poster: thumb('CaminandesLlamigos'), backdrop: thumb('CaminandesLlamigos'), maker: 'Pablo Vazquez' },
  { id: 10331, mediaType: 'movie', title: 'Night of the Living Dead', date: '1968-10-04', genres: [27, 53], runtime: 96, rating: 7.5, votes: 2200, popularity: 90, overview: 'Strangers barricade themselves inside a farmhouse as the recently dead rise and close in.', poster: thumb('NightOfTheLivingDead1968-Restored'), backdrop: thumb('NightOfTheLivingDead1968-Restored'), maker: 'George A. Romero', cast: ['Duane Jones', 'Judith O’Dea', 'Karl Hardman'] },
  { id: 961, mediaType: 'movie', title: 'The General', date: '1926-12-31', genres: [12, 28, 35], runtime: 79, rating: 8.0, votes: 1100, popularity: 70, overview: 'When Union spies steal his beloved locomotive, a Southern engineer chases them through enemy lines.', poster: thumb('TheGeneralBusterKeaton1926'), backdrop: thumb('TheGeneralBusterKeaton1926'), maker: 'Buster Keaton', cast: ['Buster Keaton', 'Marion Mack'] },
  { id: 10513, mediaType: 'movie', title: 'Plan 9 from Outer Space', date: '1959-07-22', genres: [27, 878], runtime: 79, rating: 4.4, votes: 700, popularity: 55, overview: 'Aliens resurrect the dead of Earth to stop humanity from building a doomsday weapon.', poster: thumb('plan-9-from-outer-space'), backdrop: thumb('plan-9-from-outer-space'), maker: 'Ed Wood', cast: ['Gregory Walcott', 'Mona McKinnon', 'Tor Johnson'] },
  { id: 3085, mediaType: 'movie', title: 'His Girl Friday', date: '1940-01-18', genres: [35, 10749], runtime: 92, rating: 7.7, votes: 900, popularity: 50, overview: 'A newspaper editor uses every trick he knows to stop his ace reporter and ex-wife from remarrying.', poster: thumb('his_girl_friday'), backdrop: thumb('his_girl_friday'), maker: 'Howard Hawks', cast: ['Cary Grant', 'Rosalind Russell', 'Ralph Bellamy'] },
  { id: 20367, mediaType: 'movie', title: 'Detour', date: '1945-11-30', genres: [80, 18, 53], runtime: 68, rating: 7.0, votes: 400, popularity: 40, overview: 'A nightclub pianist hitchhiking to Los Angeles makes one fateful choice after another.', poster: thumb('Detour1945_201808'), backdrop: thumb('Detour1945_201808'), maker: 'Edgar G. Ulmer', cast: ['Tom Neal', 'Ann Savage'] },
  { id: 24452, mediaType: 'movie', title: 'The Little Shop of Horrors', date: '1960-09-14', genres: [35, 27], runtime: 72, rating: 6.1, votes: 400, popularity: 45, overview: 'A clumsy florist’s assistant cultivates a strange plant with a taste for human blood.', poster: thumb('TheLittleShopOfHorrors1960'), backdrop: thumb('TheLittleShopOfHorrors1960'), maker: 'Roger Corman', cast: ['Jonathan Haze', 'Jackie Joseph', 'Mel Welles'] },
]

type TvRow = [number, string, string, number[], number, number, number, number, string, string[]?]
// [id, name, firstAir, genres, episodeRuntime, rating, votes, seasons, overview, cast?]
const SERIES: TvRow[] = [
  [1396, 'Breaking Bad', '2008-01-20', [18, 80], 47, 8.9, 14000, 5, 'A chemistry teacher with a terminal diagnosis turns to making methamphetamine to secure his family’s future.', ['Bryan Cranston', 'Aaron Paul', 'Anna Gunn']],
  [60059, 'Better Call Saul', '2015-02-08', [80, 18], 47, 8.7, 5000, 6, 'Six years before he meets Walter White, a small-time lawyer slowly becomes Saul Goodman.', ['Bob Odenkirk', 'Rhea Seehorn', 'Jonathan Banks']],
  [66732, 'Stranger Things', '2016-07-15', [18, 10765, 9648], 60, 8.6, 17000, 4, 'When a boy vanishes, a small town uncovers secret experiments, terrifying forces and one strange girl.', ['Millie Bobby Brown', 'Winona Ryder', 'David Harbour']],
  [70523, 'Dark', '2017-12-01', [80, 18, 9648, 10765], 55, 8.4, 6800, 3, 'A missing child sets four families on a frantic hunt across three generations of their small town.'],
  [95396, 'Severance', '2022-02-17', [18, 9648, 10765], 50, 8.4, 2400, 2, 'Office workers whose memories are surgically divided between work and personal lives begin to wonder why.', ['Adam Scott', 'Britt Lower', 'Patricia Arquette']],
  [87108, 'Chernobyl', '2019-05-06', [18], 60, 8.7, 6000, 1, 'The true story of the 1986 nuclear disaster and the people who sacrificed everything to contain it.'],
  [76331, 'Succession', '2018-06-03', [18, 35], 60, 8.3, 3000, 4, 'The ageing head of a media empire toys with which of his scheming children will take over.'],
  [136315, 'The Bear', '2022-06-23', [18, 35], 30, 8.2, 1300, 3, 'A fine-dining chef comes home to Chicago to run his late brother’s chaotic sandwich shop.'],
  [100088, 'The Last of Us', '2023-01-15', [18, 10759], 55, 8.6, 5000, 2, 'Years after a pandemic, a smuggler is hired to get a teenage girl out of a quarantine zone.'],
  [94605, 'Arcane', '2021-11-06', [16, 18, 10765, 10759], 40, 8.7, 4000, 2, 'Two sisters end up on opposite sides of a war between a gleaming city and its oppressed underbelly.'],
  [2316, 'The Office', '2005-03-24', [35], 22, 8.6, 4000, 9, 'A mockumentary about the everyday lives of the employees of a paper company branch.'],
  [1668, 'Friends', '1994-09-22', [35, 18], 22, 8.4, 7000, 10, 'Six friends navigate work, love and life in New York City.'],
  [48891, 'Brooklyn Nine-Nine', '2013-09-17', [35, 80], 22, 8.2, 3500, 8, 'A gifted but immature detective clashes with his strict new captain.'],
  [97546, 'Ted Lasso', '2020-08-14', [35, 18], 30, 8.4, 2600, 3, 'An American football coach with no soccer experience is hired to manage an English club.'],
  [67070, 'Fleabag', '2016-07-21', [35, 18], 25, 8.1, 1600, 2, 'A dry-witted woman navigates life and grief in London.'],
  [19885, 'Sherlock', '2010-07-25', [80, 18, 9648], 88, 8.5, 5000, 4, 'A modern update finds the famous sleuth and his doctor partner solving crime in 21st-century London.'],
  [65494, 'The Crown', '2016-11-04', [18], 58, 8.2, 2000, 6, 'The political rivalries and romances of Queen Elizabeth II’s reign.'],
  [82856, 'The Mandalorian', '2019-11-12', [10765, 10759, 18], 38, 8.4, 9000, 3, 'A lone bounty hunter makes his way through the outer reaches of the galaxy.'],
  [82728, 'Bluey', '2018-10-01', [16, 35, 10762, 10751], 7, 8.8, 700, 3, 'An energetic six-year-old dog turns everyday family life into extraordinary adventures.'],
  [246, 'Avatar: The Last Airbender', '2005-02-21', [16, 10759, 10765, 10762], 23, 8.7, 4000, 3, 'A young boy who can bend all four elements must master them to end a hundred-year war.'],
  [68595, 'Planet Earth II', '2016-11-06', [99], 50, 9.1, 1500, 1, 'A new look at the natural world, filmed with the latest technology.'],
  [62560, 'Mr. Robot', '2015-05-27', [80, 18, 9648], 49, 8.3, 4000, 4, 'A cybersecurity engineer with social anxiety is recruited by a mysterious hacker collective.'],
  [42009, 'Black Mirror', '2011-12-04', [10765, 18, 9648], 60, 8.3, 4900, 6, 'Standalone stories about technology and the unexpected consequences of using it.'],
  [93405, 'Squid Game', '2021-09-17', [10759, 9648, 18], 54, 7.8, 14000, 2, 'Hundreds of cash-strapped players accept an invitation to compete in deadly children’s games.'],
  [119051, 'Wednesday', '2022-11-23', [10765, 9648, 35], 50, 8.5, 8000, 2, 'Wednesday Addams investigates a murder spree while making new friends at Nevermore Academy.'],
  [126308, 'Shōgun', '2024-02-27', [18, 10768], 60, 8.6, 1100, 1, 'An English sailor shipwrecked in feudal Japan becomes entangled in a lord’s struggle for power.'],
]

/* ---------- deterministic filler ---------- */

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0xffffffff
  }
}
const pick = <T,>(r: () => number, arr: readonly T[]) => arr[Math.floor(r() * arr.length)]!

const ADJ = ['Silent', 'Neon', 'Paper', 'Hollow', 'Golden', 'Last', 'Midnight', 'Northern', 'Crimson', 'Quiet', 'Electric', 'Lost', 'Velvet', 'Distant', 'Broken', 'Hidden', 'Salt', 'Winter', 'Wild', 'Glass']
const NOUN = ['Harbor', 'Monsoon', 'Lanterns', 'Orchard', 'Signal', 'Frontier', 'Tide', 'Kingdom', 'Letters', 'Ridge', 'Comet', 'Garden', 'River', 'Atlas', 'Echo', 'Station', 'Summer', 'Mountain', 'Archive', 'Valley']
const PLACES = ['Kathmandu', 'Lisbon', 'Osaka', 'a mountain village', 'a coastal town', 'Lagos', 'a lunar colony', 'Mexico City', 'a frozen research base', 'Pokhara', 'Marseille', 'a desert outpost']
const WHO = ['a retired detective', 'two estranged sisters', 'a young cartographer', 'an exhausted nurse', 'a con artist', 'a teenage inventor', 'a widowed baker', 'a disgraced pilot', 'a street musician', 'an ambitious journalist']
const WHAT = ['uncovers a secret that could unravel the whole town', 'must choose between loyalty and the truth', 'sets out on one last journey', 'is pulled into a conspiracy far bigger than expected', 'learns that family is not always blood', 'races against time to keep a promise', 'finds an unlikely friend', 'gets one chance to set things right']
const FIRST = ['Aarav', 'Mira', 'Jonah', 'Sana', 'Leo', 'Priya', 'Tomas', 'Ines', 'Kofi', 'Yuki', 'Nadia', 'Elias', 'Asha', 'Rafael', 'Hana', 'Dev', 'Clara', 'Omar', 'Lena', 'Bikash']
const LAST = ['Okafor', 'Sharma', 'Lindqvist', 'Moreau', 'Tanaka', 'Gurung', 'Silva', 'Novak', 'Haddad', 'Mensah', 'Rossi', 'Thapa', 'Kowalski', 'Achebe', 'Park', 'Fischer']
const MOVIE_GENRE_IDS = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752, 37]
const TV_GENRE_IDS = [10759, 16, 35, 80, 99, 18, 10751, 10762, 9648, 10765, 10768]

function filler(kind: 'movie' | 'tv', count: number, seed: number, startId: number): MockTitle[] {
  const r = rng(seed)
  const used = new Set<string>()
  const out: MockTitle[] = []
  for (let i = 0; out.length < count; i++) {
    let title = `The ${pick(r, ADJ)} ${pick(r, NOUN)}`
    if (r() < 0.3) title = `${pick(r, ADJ)} ${pick(r, NOUN)}`
    if (used.has(title)) title = `${title} ${['II', 'Returns', 'Rising'][i % 3]}`
    if (used.has(title)) continue
    used.add(title)
    const pool = kind === 'movie' ? MOVIE_GENRE_IDS : TV_GENRE_IDS
    const genres = [...new Set([pick(r, pool), pick(r, pool)])]
    const year = 1978 + Math.floor(r() * 49)
    const month = String(1 + Math.floor(r() * 12)).padStart(2, '0')
    const day = String(1 + Math.floor(r() * 27)).padStart(2, '0')
    out.push({
      id: startId + i,
      mediaType: kind,
      title,
      date: `${year}-${month}-${day}`,
      genres,
      runtime: kind === 'movie' ? 72 + Math.floor(r() * 90) : 22 + Math.floor(r() * 40),
      rating: Math.round((4.8 + r() * 4) * 10) / 10,
      votes: Math.floor(50 + r() * 5000),
      popularity: Math.round(r() * 60 * 10) / 10,
      overview: `In ${pick(r, PLACES)}, ${pick(r, WHO)} ${pick(r, WHAT)}.`,
      cast: Array.from({ length: 6 }, () => `${pick(r, FIRST)} ${pick(r, LAST)}`),
      maker: `${pick(r, FIRST)} ${pick(r, LAST)}`,
      seasons: kind === 'tv' ? 1 + Math.floor(r() * 4) : undefined,
    })
  }
  return out
}

function fromRow(row: Row, i: number): MockTitle {
  const [id, title, date, genres, runtime, rating, votes, overview, cast] = row
  return { id, mediaType: 'movie', title, date, genres, runtime, rating, votes, overview, cast, popularity: 400 - i * 4 }
}

function fromTvRow(row: TvRow, i: number): MockTitle {
  const [id, title, date, genres, runtime, rating, votes, seasons, overview, cast] = row
  return { id, mediaType: 'tv', title, date, genres, runtime, rating, votes, seasons, overview, cast, popularity: 380 - i * 6 }
}

export const mockMovies: MockTitle[] = [
  ...MOVIES.map(fromRow),
  ...LIBRARY,
  ...filler('movie', 140, 7, 700000),
]

export const mockSeries: MockTitle[] = [...SERIES.map(fromTvRow), ...filler('tv', 50, 11, 800000)]

export const mockById = new Map<string, MockTitle>(
  [...mockMovies, ...mockSeries].map((t) => [`${t.mediaType}:${t.id}`, t]),
)

/* ---------- people ---------- */

export interface MockPerson {
  id: number
  name: string
  credits: { key: string; character: string }[]
}

const people = new Map<string, MockPerson>()
let nextPersonId = 5000000
for (const t of [...mockMovies, ...mockSeries]) {
  ;(t.cast ?? []).forEach((name, i) => {
    let p = people.get(name)
    if (!p) {
      p = { id: nextPersonId++, name, credits: [] }
      people.set(name, p)
    }
    p.credits.push({ key: `${t.mediaType}:${t.id}`, character: i === 0 ? 'Lead' : 'Supporting role' })
  })
}
export const mockPeople = [...people.values()]
export const mockPersonById = new Map(mockPeople.map((p) => [p.id, p]))
export const personIdByName = new Map(mockPeople.map((p) => [p.name, p.id]))

/* ---------- providers ---------- */

const PROVIDERS = ['StreamBox', 'CinePass', 'Reelhouse', 'Kino+', 'Popcorn TV', 'Marquee']

export function mockProviders(t: MockTitle) {
  if (LIBRARY.some((l) => l.id === t.id)) return {}
  const r = rng(t.id)
  if (r() < 0.25) return {}
  const mk = (i: number) => ({ provider_id: 100 + i, provider_name: PROVIDERS[i]!, logo_path: null, display_priority: i })
  const a = Math.floor(r() * PROVIDERS.length)
  const b = (a + 1 + Math.floor(r() * (PROVIDERS.length - 1))) % PROVIDERS.length
  return {
    US: {
      link: `https://www.themoviedb.org/${t.mediaType}/${t.id}/watch?locale=US`,
      flatrate: [mk(a)],
      rent: r() < 0.6 ? [mk(b)] : undefined,
      buy: r() < 0.5 ? [mk(b)] : undefined,
    },
  }
}
