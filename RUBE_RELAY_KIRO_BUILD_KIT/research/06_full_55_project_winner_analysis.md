# Reddit / Devvit Hackathon Game Research
## Comparative analysis of 55 projects across five competitions

**Purpose:** Use the five supplied Markdown inventories to understand what made selected Reddit games distinctive, how official award categories actually worked, what common design patterns recur, and what to build differently for a future Reddit / Devvit game hackathon.

**Inventory reviewed:** 5 Markdown files × 11 projects = **55 projects**.

**Research basis:** The supplied Markdown files were reopened and checked; official Devpost event briefs and winner announcements were reviewed; accessible project write-ups and developer descriptions were used to identify each game's core loop and design features.

**Important limitation:** This is desk research, not a claim that all 55 live games were personally play-tested end-to-end. A project description can establish what its creator says the game does, but it cannot prove that every feature worked reliably, that the current subreddit still runs the game, or that the judges evaluated that feature positively. Where the official sources do not explain why a specific project won, the report labels its design interpretation as analysis rather than a confirmed judge rationale. The actual judging weights are not published consistently across these five events.

---

# 1. Executive findings

The strongest recurring pattern is not “make a big game” or “use impressive technology.” It is:

> **A simple, satisfying action creates a useful contribution; that contribution changes a shared community experience; the changing community experience gives people a reason to return.**

Across the 55 projects, the most reusable design patterns are:

1. **One clear core action:** draw, guess, build, arrange, swipe, vote, connect, race, care for a pet, or make a tactical choice.
2. **A community consequence:** another player's action changes a shared board, level pool, card, village, tower, story, pet, leaderboard, or daily result.
3. **Freshness:** daily puzzles, daily prompts, rotating levels, recurring challenges, unlocks, evolving worlds, or a social state that changes between visits.
4. **Creator-to-player loop:** one player makes a puzzle, drawing, level, map, track, object, sprite, meme, or mini-game; other players consume, remix, solve, vote on, or compete against it.
5. **A reason to discuss:** users compare scores, debate a definition, vote on a creation, challenge a level, solve a clue, or see how the community changed the game.
6. **A low-friction demo:** judges and ordinary Redditors can understand the task from the post itself and start playing without a long explanation.
7. **Product finish:** a coherent visual identity, responsive layout, reliable state, good empty states, clear instructions, and few bugs.

The official Games with a Hook judging explanation is unusually direct: experiences that encourage people to interact, create conversations, contribute over time, and return to see what happened tend to score well on Reddit fit. The judges also said a compelling hook can make someone curious to explore the subreddit or feel that they would miss something by not returning.

## The most important correction to the five inventories

The files contain the first 11 gallery cards shown in each screenshot. They are **not** five lists in which card #1 is the single winner and cards #2–#11 are automatically honorable mentions.

- Some events had separate category awards.
- Games and Puzzles had first-, second-, and third-place results in three separate categories.
- A few projects in the gallery slice were not named in the official winners or honorable-mentions announcements.
- The first 11 gallery cards do not include every official winner or honorable mention.

The official award audit is in Section 2. Use that as the reliable award classification.

---

# 2. Official award audit — what actually won

## A. Fun and Games with Devvit Web (2025)

**Official awards represented in your file:**
- **Oneline** — Best UGC App.
- **Hexaword** — Best Daily Game App.

**The other nine projects in your file were official honorable mentions:**
Tankdit!, Exquisite Deck, BlockJam, Training Data Microgames, Colorwar, Wordpaths, Out Floop, MiceMazeRace, and Wreflecto.

**What this tells us:** The contest separated two different strengths. Oneline showed a compelling way to make player-created content and community guessing central to the game. Hexaword showed that a tightly designed recurring puzzle could be a strong daily product. Neither award implies that UGC and daily play are the same design problem.

Official announcement: https://developers.reddit.com/docs/blog/fun-and-game-hackathon-winners

## B. Games with a Hook (2026)

**Official award winners represented in your file:**
- **Sketchy Solutions** — Best App with a Hook.
- **Cattack!** — Best Use of Phaser.
- **TinTen** — Best Use of User Contributions.

**Important winner missing from your 11-game file:**
- **Dictionary Fills** — Best Use of Retention Mechanics.

**Official honorable mentions in your file:**
Left for Loot, Echoic, Myndrot, Miirps, Hearthvale, Delta-V Racing, and Gradient Descent.

**Reddictionary** is in the gallery slice but is not named in the official winners or honorable-mentions list. Do not label it an honorable mention based only on its position in the gallery.

Official announcement: https://www.reddit.com/r/Devvit/comments/1vfog10/games_with_a_hook_hackathon_winners/

## C. Reddit and Kiro: Community Games Challenge (2025)

**Official awards represented in your file:**
- **Tower Race** — Community Game Winner.
- **BlockRift** — Kiro Challenge Winner. This was a separate developer-experience award, not the Community Game Winner award.

**The other nine projects in your file were official Community Game honorable mentions:**
PixelSandbox, Avatar Arena, Golfddit, Skyscrabbel, Iso Realms, HexIsles, Thread Square, RES-9000, and Stonefall.

**What this tells us:** Community Game judging and Kiro developer-workflow judging were separate tracks. BlockRift's award should not be interpreted as evidence that its gameplay won the main community-game category.

Official announcement: https://communitygames2025.devpost.com/updates/40100-announcing-the-community-games-challenge-winners

## D. Games and Puzzles (2024)

This event awarded three places in each category, not one overall winner.

| Category | 1st place | 2nd place | 3rd place |
|---|---|---|---|
| Word Game | Emoji Charades | PoppedCorn | Word Trail Game |
| Puzzle Game | Pixel Together | N_0V1 | Laddergram |
| Tabletop Game | Daily Dungeon | Fingerholers | Suspicious Skyscraper(s) |

**Additional winner missing from your 11-game file:** **575** won the User Generated Content Award.

**Story Stitch** and **Quiz Rush** are in the gallery slice but are not named in the official winner announcement. They should not be described as official award winners or honorable mentions on the evidence currently available.

Official announcement: https://www.reddit.com/r/Devvit/comments/1hvz8s8/announcing_the_games_and_puzzles_hackathon_winners/

## E. Reddit Daily Games (2026)

**Official award winners represented in your file:**
- **BridgeDit!** — Best Daily Game.
- **Sneakle** — Best Use of GameMaker.
- **krawlings** — Best Use of User Contributions.
- **SerpenTiles** — Best Mobile Gameplay.

**Official honorable mentions represented in your file:**
Monster Dating, XO Math Puzzles, Fully Packed, Iso Chess, Quipit, Just Meme It, and ModDesk 98.

The event's full honorable-mention list also included Spectrum 6, Totalled, and Just Golf It, which are not among the first 11 cards in your file.

Official announcement: https://www.reddit.com/r/Devvit/comments/1rffubl/announcing_the_reddit_daily_games_hackathon/

---

# 3. What the five competitions actually asked developers to build

These events share values, but their published briefs were not identical.

| Event | Main emphasis in the published brief | What that means for a new entry |
|---|---|---|
| Games and Puzzles (2024) | Delightful UX, category relevance, originality, and being uniquely suited to Reddit. The official rules state that the four judging criteria were equally weighted. | A good puzzle still needed its own identity and a community reason to exist on Reddit. |
| Fun and Games (2025) | UGC games and Daily Games; fresh recurring content, Reddit discussion, and a well-tested, polished experience. | Design either a compelling player-creation system or a recurring content loop—or combine them well. |
| Community Games (2025) | Synchronous or asynchronous multiplayer that brings Redditors together; a concept-complete, polished app; separate Kiro developer-experience award. | Demonstrate real social mechanics, not just single-player gameplay with a leaderboard. |
| Daily Games (2026) | Delightful UX, polish, Reddit integration, fresh recurring content, plus separate GameMaker, mobile, and UGC awards. | The daily loop must be good, and mobile / UGC / engine use can provide an additional category advantage. |
| Games with a Hook (2026) | Delightful UX, polish, Reddit-y community value, and a compelling reason to return; separate Phaser, retention, and UGC awards. | Build anticipation and a growing community experience—not a one-session novelty. |

## Criteria worth designing against

### 1. Delightful UX
The game should be intuitive and enjoyable to discover. The first screen should tell the player what to do. A project should not need the developer standing beside the judge to explain the controls.

### 2. Originality
A familiar mechanic can work if it has a meaningful twist, a distinctive theme, a new social structure, or a new type of player contribution. A bare clone of a known puzzle or arcade game is a weaker proposition.

### 3. Relevance to interactive posts
The game should use Reddit's interactive-post format as part of its design. It should feel like a game that belongs in a feed or subreddit, not simply a separate website embedded in a post.

### 4. Reddit-native community value
“Reddit-y” does not mean putting Snoo, karma, or subreddit names into the game. The more important idea is making use of communities, discussion, comments, posts, flair, shared identity, voting, and participation.

### 5. Freshness and retention
The user should have a reason to return: a daily puzzle, a changing world, a new level, an evolving pet, a community milestone, a continuing story, or a fresh challenge.

### 6. Polish and launch-readiness
The app should be concept-complete, responsive, stable, and close to something a community could actually use. The Community Games brief specifically called out a custom first screen and responsive design; the Daily Games and Hook briefs emphasized tested, near-launch-ready quality.

### 7. Evidence through the demo post
Several briefs require an app listing plus a public subreddit post running the game. The Hookathon and Community Games briefs explicitly say judging will primarily evaluate community play through the demo link. The post should be self-explanatory.

### 8. Special category fit
A technical award is not a substitute for a good game. Use Phaser, GameMaker, or another engine when it makes the experience better. For a special award, show the engine's contribution clearly rather than merely listing the tool in “Built with.”

### Important transparency note
The published briefs do not provide a consistent numeric score breakdown across all five events. In the Games and Puzzles official rules, the four principal criteria are explicitly described as equally weighted. In the other events, the published criteria are listed, but the weighting is not consistently disclosed. Reddit's Games with a Hook follow-up says judging is multi-round with multiple judges, but it does not publish the judges' individual scores or time spent per submission. Treat the conclusions in this report as evidence-based design analysis, not a reconstruction of secret judge scores.

---

# 4. Project-by-project research — all 55 games

The entries below use four lenses:
- **Core loop:** what the player does.
- **Distinctive element:** what makes the concept different.
- **Design lesson:** what a future builder can learn.
- **Award status:** official status, not inferred from gallery position.

## Set 1 — Fun and Games with Devvit Web

### 1. Oneline
**Award:** Best UGC App.

**Core loop:** A player receives a word, draws it in one continuous line, and shares the drawing. Other players try to guess the word. The game also describes word difficulty, levels / XP, achievements, word suggestions, and community participation.

**Distinctive element:** The creation mechanic is extremely constrained—one continuous stroke—but the result is open-ended. The creator makes the content and the audience supplies the interpretation. A simple drawing becomes a social guessing object.

**Why it is a strong example:** The rule is instantly understandable, the act of drawing is expressive, and every submitted drawing can generate comments and guesses. It has a natural creator → audience → feedback loop.

**Design lesson:** UGC works best when the contribution is easy to make, visible to others, and directly playable or discussable. Do not make content creation a separate, complicated editor if a small number of expressive controls can produce enough variety.

### 2. Hexaword
**Award:** Best Daily Game App.

**Core loop:** Players arrange hexagonal word-fragment tiles into a target arrangement so that adjacent fragments form words. Players solve the daily board and compare their score or time.

**Distinctive element:** It combines word knowledge with spatial arrangement. The geometry is part of the puzzle rather than a decorative board. The project describes puzzle-generation and filtering work to produce valid and fair boards.

**Why it is a strong example:** It has one repeatable daily challenge, a recognizable goal, and enough combinatorial depth that users can compare solutions and performance.

**Design lesson:** A good daily game does not need endless content. One carefully designed daily puzzle can be valuable when it is fair, solvable, satisfying, and comparable across the community.

### 3. Tankdit!
**Award:** Official honorable mention.

**Core loop:** Players create and play 3D tank-shooter maps. The experience includes community-created maps and Reddit-oriented recognition for map creators.

**Distinctive element:** The game is not only a shooter; it is also a level-sharing platform. Community maps become the content supply.

**Design lesson:** A creator mode can turn a finite game into a platform for new experiences. But map creation needs a low-friction editor, clear publishing, good discovery, and safeguards against broken or poor-quality levels.

### 4. Exquisite Deck
**Award:** Official honorable mention.

**Core loop:** Community members contribute portions of card artwork. Users vote on contributions, and the selected pieces become part of a shared deck or final card-art result.

**Distinctive element:** It borrows from collaborative drawing and “exquisite corpse” play, but gives the contributions a collective artifact to build toward.

**Design lesson:** The strongest UGC is consequential. Users should be able to see how their work changes the shared result, and the game should celebrate the contributors rather than treating their work as disposable input.

### 5. BlockJam
**Award:** Official honorable mention.

**Core loop:** A grid-based sliding-block puzzle in which players move blocks toward matching exits while dealing with obstacles or constraints. It also includes a puzzle builder.

**Distinctive element:** It combines a familiar spatial puzzle with user-created levels.

**Design lesson:** A recognizable mechanic helps onboarding, while a level editor extends replayability. To stand out, the builder and community challenge loop must be as polished as the base puzzle.

### 6. Training Data Microgames
**Award:** Official honorable mention.

**Core loop:** Players complete short, varied microgames framed as collecting training data for an AI. The project also describes letting users create or propose microgames through prompts.

**Distinctive element:** Rather than one fixed game, it is closer to a collection or platform of microgames. The AI-training premise provides a humorous wrapper for varied interactions.

**Design lesson:** A flexible game format can create huge content variety, but variety alone is not quality. Each microgame needs consistent controls, clear instructions, and a quality filter so the collection feels coherent.

### 7. Colorwar
**Award:** Official honorable mention.

**Core loop:** A small-grid territory-capture puzzle. Players choose colors to expand across adjacent cells under a limited number of moves.

**Distinctive element:** It turns a simple flood-fill mechanic into a constrained strategy problem. The small board makes it easy to understand and compare.

**Design lesson:** A tiny ruleset can create meaningful optimization. The risk is familiarity: a well-known mechanic needs a distinctive theme, community mode, or twist to avoid looking like a clone.

### 8. Wordpaths
**Award:** Official honorable mention.

**Core loop:** Players connect a start word to a target word through a sequence of related or valid word transitions. The project also describes daily play and user-created challenges.

**Distinctive element:** It makes language into a navigable path rather than a single answer.

**Design lesson:** Good word games produce explainable results. Sharing a path lets players compare how they reasoned, not only whether they got the answer.

### 9. Out Floop
**Award:** Official honorable mention.

**Core loop:** A physics puzzle in which the player manipulates a ring or loop to detach it from a constrained shape or structure.

**Distinctive element:** The challenge is tactile and spatial. The player understands the goal quickly but must mentally model the geometry and motion.

**Design lesson:** A single mechanic can be enough when it produces repeated “I almost have it” moments. Add escalating variations and shareable results rather than many unrelated mechanics.

### 10. MiceMazeRace
**Award:** Official honorable mention.

**Core loop:** Players draw a path for a mouse to follow through a maze or course. Terrain, obstacles, collectibles, and speed affect the run. The project also describes custom track creation and racing.

**Distinctive element:** The drawing itself controls the route and affects performance. It combines puzzle planning, skill, and user-generated tracks.

**Design lesson:** A creative control scheme is a strong differentiator when the control directly affects the outcome. User-made levels add a long-term content loop.

### 11. Wreflecto
**Award:** Official honorable mention.

**Core loop:** A daily word-square puzzle inspired by the Sator Square. Players arrange or interpret words in a constrained square and compare results.

**Distinctive element:** It uses an ancient word-square structure and reframes it as a modern daily challenge, with solving, sharing, and progression elements.

**Design lesson:** An old puzzle can feel fresh when its constraints are explained elegantly, the daily board is well curated, and users can compare their solutions.

---

## Set 2 — Games with a Hook

### 12. Sketchy Solutions
**Award:** Best App with a Hook.

**Core loop:** Players receive an absurd problem or scenario and draw an invention or solution using a simple drawing surface and visual assets. The community views and votes on submissions.

**Distinctive element:** The game prompt invites humorous, unexpected creativity. The output is social content that people want to inspect and react to.

**Why it is a strong example:** The hook is not just the drawing tool. It is the curiosity of seeing what other users invented. The subreddit becomes a gallery of surprises.

**Design lesson:** Build for the audience's curiosity. A good community game should make the next post or next contribution tempting to open.

### 13. Cattack!
**Award:** Best Use of Phaser.

**Core loop:** A cat-themed adventure / card-battle roguelike. Players explore, avoid enemies, gather cards or gear, and enter short turn-based battles that use poker-like hand combinations and card effects. The project also describes asynchronous competition.

**Distinctive element:** It combines a recognizable card-hand mechanic with roguelike progression and a strong companion theme.

**Why it is a strong example:** It demonstrates a rich game feel and a meaningful use of a game framework. Its award was specifically for Phaser use, so it is a useful technical reference, but not evidence that every entry should be a long-form roguelike.

**Design lesson:** Use a game engine to support expressive mechanics, animations, and feedback. Keep the opening experience short enough that a Reddit user can understand the fun before committing to a longer run.

### 14. Reddictionary
**Award:** Not listed in the official winners or honorable-mentions announcement.

**Core loop:** Users propose words, add definitions and images, and vote. The winning definition or image becomes part of a community-created dictionary entry.

**Distinctive element:** It is an accumulating community reference rather than a conventional score-based game.

**Design lesson:** Community knowledge can become game content. Make sure the contribution process is well moderated, searchable, and rewarding. This is a promising Reddit-native concept even though the official announcement does not list it as a winner or honorable mention.

### 15. TinTen
**Award:** Best Use of User Contributions.

**Core loop:** Users can contribute music, create or upload tracks, and generate rhythm-game content; the project also describes sprite or art creation and custom levels.

**Distinctive element:** Players are not just playing a fixed rhythm chart; user contributions can produce new playable tracks and visual assets.

**Why it is a strong example:** The creator system is directly linked to the gameplay. A user-made contribution becomes a challenge for someone else.

**Design lesson:** User-generated content is most powerful when it becomes new playable material, not just a profile customization. Make it easy to create, review, publish, and play other people's work.

### 16. Gradient Descent
**Award:** Official honorable mention.

**Core loop:** Players guide a spacecraft by writing or choosing mathematical functions that affect its path through space, avoiding obstacles and collecting targets. The project describes campaign levels, daily levels, leaderboards, and a level editor.

**Distinctive element:** The player uses mathematical thinking as a control mechanic. The equation is not a trivia answer; it changes the movement.

**Design lesson:** Educational subject matter becomes game-like when it is the actual control system. Explain the rules with a short tutorial and make failure informative rather than punishing.

### 17. Miirps
**Award:** Official honorable mention.

**Core loop:** Players care for a virtual creature or pet—naming, feeding, washing, playing, decorating, and showing it off. The project also describes battles and social interaction between players' creatures.

**Distinctive element:** It combines pet attachment and collection with community-facing interactions. The creature itself becomes a reason to return.

**Design lesson:** Persistent entities create emotional continuity. If users are caring for something, give them visible changes and meaningful interactions rather than a checklist of empty daily chores.

### 18. Left for Loot
**Award:** Official honorable mention.

**Core loop:** An extraction-style action RPG. Players enter dangerous zones, fight or auto-resolve encounters, manage equipment, and risk losing loot on death. A shared town and economy connect players.

**Distinctive element:** Risk and loss make decisions matter. The extraction premise creates tension that an ordinary score chase may not have.

**Design lesson:** Stakes can create retention, but make losses fair and comprehensible. Long-form RPG systems need careful onboarding and should not make a first-time Reddit visitor feel they have to grind for hours.

### 19. Myndrot
**Award:** Official honorable mention.

**Core loop:** An unusual adventure / party-growth experience in which defeated creatures or characters can join the player's growing group. The project describes a quirky world and animal companions.

**Distinctive element:** The party grows through encounters, creating a collection and discovery loop.

**Design lesson:** A distinctive world and character system can make a familiar progression structure memorable. For Reddit, connect the progression to shared challenges, player-made content, or community events so that it is not only a solo campaign.

### 20. Echoic
**Award:** Official honorable mention.

**Core loop:** A shared daily sound / resonance-style puzzle board with a limited number of taps. The project also describes a hidden portal or alternate story mode with changed rules.

**Distinctive element:** It layers a simple daily puzzle with a secret discovery and narrative expansion.

**Design lesson:** A second layer of discovery can create a powerful return hook. Make the first puzzle complete and satisfying on its own; let the hidden layer reward curiosity rather than block basic play.

### 21. Hearthvale
**Award:** Official honorable mention.

**Core loop:** Each subreddit has a shared village. Players farm, craft, trade, and contribute to collective upgrades. Community resources and milestones help expand the settlement.

**Distinctive element:** The community progresses together. A player's actions have a visible effect on a place that persists between visits.

**Design lesson:** Persistent shared worlds can create social responsibility and belonging. Make collective progress visible, make individual contributions legible, and ensure new players can still make a useful contribution.

### 22. Delta-V Racing
**Award:** Official honorable mention.

**Core loop:** A vector-based racing game on graph-paper-like tracks. Players choose velocity vectors, negotiate physics-based movement, and compete on tracks. The project describes ghost racers, leaderboards, and a community track editor.

**Distinctive element:** The control system is mathematical and strategic rather than conventional steering.

**Design lesson:** A distinctive physics model can create deep skill expression. Community track creation gives the skill loop new content, but the tutorial must teach vector movement visually.

---

## Set 3 — Community Games Challenge

### 23. Tower Race
**Award:** Community Game Winner.

**Core loop:** Players run or climb through a tower and challenge other players' towers. The project describes a loop where a tower's builder benefits from the outcomes of visitors' runs, creating a relationship between the builder and challengers.

**Distinctive element:** It is an asynchronous competition in which a player's own level becomes another player's obstacle. One player's failed attempt can feed the builder's progression.

**Why it is a strong example:** It connects individual play into a chain of community-generated challenges. The post is not just a place to launch the game; the post itself becomes the challenge object.

**Design lesson:** Asynchronous multiplayer is practical for Reddit's distributed communities. Give each player a role in creating, challenging, or changing the next player's experience.

### 24. BlockRift
**Award:** Kiro Challenge Winner, a separate developer-experience category.

**Core loop:** A 3D voxel sandbox where users build, explore, and interact in a shared world. The write-up describes persistent worlds, real-time collaboration, chat, and voting or feedback on creations.

**Distinctive element:** It attempts a persistent multiplayer sandbox rather than a quick daily puzzle.

**Design lesson:** Real-time worlds can make community play central, but they bring substantial performance, synchronization, and onboarding challenges. The Kiro award should be understood as a development-workflow award, not a claim that BlockRift won the main community game prize.

### 25. PixelSandbox
**Award:** Official Community Game honorable mention.

**Core loop:** A falling-sand / material simulation with interacting materials such as sand, water, fire, lava, and plants. Users create scenes and share them as interactive posts that others can load and remix.

**Distinctive element:** The simulation is both a toy and a creation system. Users can build on other users' experiments.

**Design lesson:** A sandbox is strongest when creations are portable, remixable, and visible in the feed. Provide attribution and a clear “remix this” path.

### 26. Avatar Arena
**Award:** Official Community Game honorable mention.

**Core loop:** Players use Reddit avatars as their battle personas and fight in turn-based encounters.

**Distinctive element:** It turns a recognizable piece of Reddit identity into a game character.

**Design lesson:** Personal identity can help players feel invested. But a Reddit avatar alone is not deep Reddit integration; give players meaningful community interactions and avoid making the concept only a reskinned battle game.

### 27. Golfddit
**Award:** Official Community Game honorable mention.

**Core loop:** Players build, play, and remix arcade-style golf courses. Courses can be shared and scored through leaderboards.

**Distinctive element:** It connects a simple skill game to a user-generated course ecosystem.

**Design lesson:** A creator-player loop is a reliable source of replayability: create a course, challenge others, receive feedback, improve it, and share the next version.

### 28. Skyscrabbel
**Award:** Official Community Game honorable mention.

**Core loop:** Players gather resources, craft bricks, upgrade production, and contribute to a shared tower. The project describes shared milestones and disruptive events such as pests.

**Distinctive element:** It is a persistent cooperative clicker with a shared structure that visibly grows.

**Design lesson:** Collective progress creates a reason to check back. Avoid making participation feel like passive tapping; each action should have a clear contribution or strategic choice.

### 29. Iso Realms
**Award:** Official Community Game honorable mention.

**Core loop:** Tactical, turn-based grid combat with character classes, campaigns or challenges, and a map editor.

**Distinctive element:** The level editor gives the community a way to design the tactical situations other players solve.

**Design lesson:** Strategy games can work on Reddit if matches are asynchronous and the board state is easy to resume. Keep the first battle short and use community-created maps to make the game social.

### 30. HexIsles
**Award:** Official Community Game honorable mention.

**Core loop:** Users create or modify a shared hex-based pixel world using a large tile set. The project describes tile creation, tile libraries, public or private worlds, and chat.

**Distinctive element:** A shared map becomes a community canvas. Players can contribute small pieces that form a larger world.

**Design lesson:** Many small contributions can produce a compelling shared artifact. Define ownership, editing permissions, moderation, and attribution before the world grows.

### 31. Thread Square
**Award:** Official Community Game honorable mention.

**Core loop:** A real-time social space for a subreddit, with avatars, movement, presence, and chat.

**Distinctive element:** It treats a subreddit like a place people can inhabit rather than a static list of posts.

**Design lesson:** Not every winning-adjacent Reddit experience must be a traditional game. Social presence itself can be a mechanic, but a submission should make its interaction goal and community value obvious.

### 32. RES-9000
**Award:** Official Community Game honorable mention.

**Core loop:** A virtual retro console that uses a generative model to create small playable games from natural-language prompts, then lets users play and compare them.

**Distinctive element:** The user-generated content is not only levels or skins; it is potentially the mini-game itself.

**Design lesson:** Generative game creation is novel, but it needs guardrails: safe execution, predictable controls, quick loading, quality filters, and a way to discover the best community-made games. AI output should not be the only source of fun.

### 33. Stonefall
**Award:** Official Community Game honorable mention.

**Core loop:** A 3D precision-stacking game in which players slide blocks into place and try to build a stable tower. Score multipliers reward accurate placement.

**Distinctive element:** Simple timing and precision with a strong visual payoff.

**Design lesson:** A simple arcade loop can be effective when the feedback is immediate and polished. To be especially Reddit-native, add a community challenge, shared target, or user-created variation beyond a personal high score.

---

## Set 4 — Games and Puzzles Hackathon

### 34. Emoji Charades
**Award:** 1st place — Word Game.

**Core loop:** Players interpret emoji sequences as clues to a movie, phrase, title, or other answer. The project also supports user-created puzzles.

**Distinctive element:** The clue is visual and compact, so it is easy to understand in a feed and easy to discuss in comments.

**Design lesson:** Make it easy for people to contribute a puzzle as well as solve one. A daily prompt plus community-created challenges is stronger than a fixed puzzle list.

### 35. PoppedCorn
**Award:** 2nd place — Word Game.

**Core loop:** Players guess movie titles from cryptic clues, wordplay, anagrams, or deliberately strange plot descriptions.

**Distinctive element:** It uses movie knowledge and humorous clue-writing as the source of difficulty.

**Design lesson:** A narrow cultural theme can make a simple guessing mechanic feel specific. Community-submitted clues can extend the content, but the game needs a clear quality and moderation process.

### 36. Word Trail Game
**Award:** 3rd place — Word Game.

**Core loop:** Players recognize or guess words from particle trails and visual word clues.

**Distinctive element:** It uses motion and visual patterns to make word recognition less conventional.

**Design lesson:** Presentation can add a fresh layer to an otherwise familiar word puzzle. Ensure that the visual clue remains legible and accessible.

### 37. Pixel Together
**Award:** 1st place — Puzzle Game.

**Core loop:** The community works together to reveal or construct an image by making pixel-level contributions. Players add to a shared puzzle rather than solving everything alone.

**Distinctive element:** The puzzle is a collective artifact. Every participant sees the effect of other participants' actions.

**Why it is a strong example:** It is immediately social, visual, and easy to understand. The subreddit can become the shared canvas.

**Design lesson:** Cooperation can be the central puzzle mechanic. Make the team's progress visible and ensure each small contribution feels useful.

### 38. N_0V1
**Award:** 2nd place — Puzzle Game.

**Core loop:** A narrative puzzle experience about an AI that was once human or awakens in a failing system. Players solve puzzles to uncover the story and progress the central character's goals.

**Distinctive element:** Puzzles are tied to a narrative mystery and a character with personality.

**Design lesson:** Narrative can make puzzle progression emotionally meaningful. Keep each puzzle short and make the story advance visibly after a solve.

### 39. Laddergram
**Award:** 3rd place — Puzzle Game.

**Core loop:** Transform a starting word into a target word by changing one letter at a time, using valid intermediate words. Players compete for an efficient path and can create challenges.

**Distinctive element:** The answer is a path, not a single word.

**Design lesson:** A small rule set can generate many puzzles. User-created endpoints and paths can make a recurring game community-driven.

### 40. Daily Dungeon
**Award:** 1st place — Tabletop Game.

**Core loop:** The subreddit acts as one shared adventurer or party. Users propose actions in comments, and community voting determines what the group does next, with dice-like resolution.

**Distinctive element:** It adapts tabletop role-playing to asynchronous Reddit participation.

**Why it is a strong example:** Comments are not merely discussion below the game; they are the input method. A community's collective decision changes the next state of the adventure.

**Design lesson:** Use an existing Reddit behavior as a game control. Voting, commenting, and shared storytelling can be mechanics when the consequences are structured and visible.

### 41. Fingerholers
**Award:** 2nd place — Tabletop Game.

**Core loop:** The project presents a risk / bankroll-management style tabletop experience. The publicly available write-up provides less detail about its complete turn-by-turn rules than some other projects in this set.

**Distinctive element:** It frames decision-making around risk and resource management rather than a conventional board-game race.

**Design lesson:** Risk-based choices can be compelling when the player understands the odds and consequences. The design needs transparent rules and fast feedback so the experience feels strategic, not arbitrary.

### 42. Suspicious Skyscraper
**Award:** 3rd place — Tabletop Game.

**Core loop:** Players have a short time window to construct the tallest possible skyscraper from a questionable inventory of building pieces or constraints. The project describes recurring daily play.

**Distinctive element:** It combines quick construction, time pressure, and humorous framing.

**Design lesson:** A short timed challenge is easy to demonstrate and compare. A daily reset gives it a recurring rhythm without requiring a long session.

### 43. Story Stitch
**Award:** Not named in the official winner announcement.

**Core loop:** Players collaboratively write a story by adding a sentence or continuing a prompt, similar to a group “crazy story” game.

**Distinctive element:** The game makes collaborative writing the main action and uses Reddit comments as a natural contribution channel.

**Design lesson:** Collaborative storytelling fits Reddit, but it is a common concept. It needs an unusually strong constraint, twist, branching structure, or game-state consequence to distinguish it.

### 44. Quiz Rush
**Award:** Not named in the official winner announcement.

**Core loop:** Players answer quiz questions under a short time limit. The project describes user-created questions and leaderboard competition.

**Distinctive element:** Fast answers and user-generated quizzes can make it work well for niche communities.

**Design lesson:** Trivia is easy to understand but also common. The strongest version uses community-specific knowledge, question creation, themed competitions, and a distinctive scoring mechanic.

---

## Set 5 — Reddit Daily Games

### 45. BridgeDit!
**Award:** Best Daily Game.

**Core loop:** Players build a bridge across a gap under constraints such as cost, stability, and time. They can solve a daily challenge and create levels to challenge others.

**Distinctive element:** Physics-based bridge construction is both visual and intuitive. The same level can support different valid solutions, giving players room to optimize.

**Why it is a strong example:** The official judges specifically praised its thoughtful UX, original daily gameplay, combination of ease and intricacy, and potential to build community through bridges and vice versa.

**Design lesson:** This is one of the best models to study: a clear daily challenge, meaningful alternative solutions, visible results, a creator mode, and comparison between players.

### 46. Sneakle
**Award:** Best Use of GameMaker.

**Core loop:** A hidden-word game on a grid. Players swipe across letters to form guesses and use feedback to discover the target word. It offers a daily challenge and additional play modes.

**Distinctive element:** It combines familiar word-search and word-guessing ideas in a distinctive grid interaction.

**Why it is a strong example:** The official judges praised its elegant combination of mechanics, daily challenge, on-theme presentation, and GameMaker execution.

**Design lesson:** Combine familiar mechanics in a new way. Do not add complexity for its own sake; the interaction should feel natural after one attempt.

### 47. SerpenTiles
**Award:** Best Mobile Gameplay.

**Core loop:** Players arrange hexagonal tiles by matching colored edges and making valid connections. The project describes multiple scoring modes and daily tile sets.

**Distinctive element:** It adapts a tile-connection puzzle into a solo-first daily game with score multipliers and tactile rearrangement.

**Why it is a strong example:** Official judges specifically liked the simple drag-and-drop and tapping experience on mobile.

**Design lesson:** Mobile-first is not just a responsive desktop layout. Design around thumb reach, touch targets, gestures, readable tile states, and a satisfying tactile response.

### 48. krawlings
**Award:** Best Use of User Contributions.

**Core loop:** Players create and care for a customizable virtual pet, feed it, play with it, unlock accessories, and interact with other players' pets. The game also includes daily speedruns, leaderboards, and a level builder.

**Distinctive element:** It brings together a persistent pet, social micro-interactions, competitive play, and user-generated platformer levels.

**Why it is a strong example:** The official judges described it as deceptively deep: the pet creates emotional attachment; the speedrun and leaderboard give competition; the level builder gives players a way to contribute content.

**Design lesson:** Multiple loops can reinforce one another if they share one identity. Avoid making them feel like unrelated minigames in a menu.

### 49. Monster Dating
**Award:** Official honorable mention.

**Core loop:** Players create or browse monster characters, interact with potential matches, and choose to romance or attack. The game uses hearts or other progression currency.

**Distinctive element:** A humorous dating-sim premise with monster characters and playful alternative outcomes.

**Design lesson:** A strong theme gives a familiar interaction a distinctive voice. Be careful that profile generation, text, and social interactions do not create a moderation burden or overwhelm the playable loop.

### 50. Quipit
**Award:** Official honorable mention.

**Core loop:** A daily phrase-assembly puzzle in which players drag connected letter pieces onto a grid. The pieces fit together according to the target phrase.

**Distinctive element:** The physical arrangement creates an “aha” moment when the phrase clicks into place.

**Design lesson:** Satisfying spatial interaction can make word puzzles feel tactile. The puzzle should be easy to start and hard enough to reward thought.

### 51. ModDesk 98 — Moderator, Please
**Award:** Official honorable mention.

**Core loop:** Players act as a subreddit moderator using a retro operating-system interface. They review posts or reports and choose actions such as approve, remove, warn, or ban according to rules and context.

**Distinctive element:** It turns the real work and judgment calls of Reddit moderation into a decision game.

**Design lesson:** A platform-specific social role can be a more meaningful Reddit hook than generic points or avatars. Make decisions nuanced, explain rule context, and show the consequences of moderation choices.

### 52. Fully Packed
**Award:** Official honorable mention.

**Core loop:** A spatial packing puzzle where players fit shapes into a grid. The project also lets the community design objects or items that can enter the game's content pool after community voting.

**Distinctive element:** User-created objects become future game pieces, so the community helps shape the daily puzzle material.

**Design lesson:** This is a strong UGC model: contribution → community review → selection → new game content. Make the route from submission to inclusion transparent.

### 53. Just Meme It
**Award:** Official honorable mention.

**Core loop:** Players respond to a daily meme prompt using an image or GIF and a caption. Other users vote on submissions; the project describes randomized presentation and leaderboard / streak elements.

**Distinctive element:** It uses meme creation and social judgment, behaviors that already fit Reddit culture.

**Design lesson:** User contributions and voting can create high engagement, but fairness matters. Randomized ordering helps prevent early submissions from receiving an unfair visibility advantage; moderation and content rules are essential.

### 54. Iso Chess
**Award:** Official honorable mention.

**Core loop:** An isometric chess game against an AI opponent, with selectable difficulty and daily checkmate puzzles based on historic games.

**Distinctive element:** It adds a polished visual style and recurring tactical puzzle to a familiar game.

**Design lesson:** A classic game can be competitive if the interface and daily content are strong. To feel more native to Reddit, add community puzzle creation, analysis discussion, or subreddit-specific tournaments.

### 55. XO Math Puzzles
**Award:** Official honorable mention.

**Core loop:** A set of small mathematical puzzle modes, including grid-based arithmetic or logic challenges. It offers daily puzzles and user-created puzzle content.

**Distinctive element:** It uses a family of short math challenges rather than one single mechanic, giving players variety.

**Design lesson:** A collection can broaden appeal, but it risks feeling unfocused. Make one mode the flagship and ensure the other modes reinforce a single clear game identity.

---

# 5. The patterns shared by the strongest projects

This section compares design patterns across projects, rather than treating all features as equally valuable.

## Pattern A — One action, many outcomes

Examples:
- Oneline: draw one continuous line; other people guess.
- Pixel Together: add a pixel; the group reveals an image.
- Sketchy Solutions: draw an invention; the community reacts and votes.
- BridgeDit!: place bridge components; physics determines whether it works.
- SerpenTiles: move a tile; the pattern and score change.
- Laddergram: change one letter; the word path evolves.

**Lesson:** A strong core action can be tiny. The depth comes from constraints, player creativity, competing solutions, or community reaction.

## Pattern B — Creation becomes the content supply

Examples:
- Tankdit! — maps.
- BlockJam — puzzles.
- MiceMazeRace — tracks.
- Exquisite Deck — card-art pieces.
- TinTen — music, beatmaps, and visual assets.
- Golfddit — golf courses.
- Iso Realms — tactical maps.
- HexIsles — tile art and shared worlds.
- PixelSandbox — simulations that can be remixed.
- krawlings — levels and pets.
- Fully Packed — user-designed puzzle objects.
- Just Meme It — memes.
- Oneline — drawings and suggested words.

**Lesson:** UGC is not “let users upload anything.” It needs a structured contribution format, a quality or moderation process, discovery, attribution, and a clear way for the contribution to affect play.

## Pattern C — The community itself is the opponent, teammate, or world

Examples:
- Daily Dungeon — the subreddit makes decisions as one adventuring party.
- Tower Race — users challenge towers made by other users.
- Hearthvale — a subreddit advances a shared village.
- Skyscrabbel — a common tower grows through community activity.
- Thread Square — the subreddit becomes a social space.
- Pixel Together — the group completes one shared image.
- Exquisite Deck — the group builds a shared artifact.

**Lesson:** Community play is not just multiplayer. It is a structure in which one user's action changes the experience of someone else.

## Pattern D — Daily content creates a shared reference point

Examples:
- Hexaword, Wreflecto, BridgeDit!, Sneakle, SerpenTiles, Quipit, Fully Packed, and XO Math Puzzles.

**Lesson:** A daily challenge gives the community a common topic. Users can compare solutions because they are playing the same challenge. The daily mechanic should be good even without a streak reward.

## Pattern E — Persistent identity builds attachment

Examples:
- krawlings and Miirps with pets.
- Avatar Arena with Reddit avatars.
- Hearthvale with the shared village.
- Skyscrabbel with a persistent tower.
- Tower Race with player-made towers.
- Thread Square with a community space.

**Lesson:** Users return when something they care about has changed or is waiting for them. Persistence needs visible, meaningful consequences—not just an XP counter.

## Pattern F — Social judgment is itself gameplay

Examples:
- Sketchy Solutions voting on inventions.
- Exquisite Deck selecting art contributions.
- Reddictionary choosing definitions.
- Just Meme It voting on memes.
- Daily Dungeon voting on party actions.
- Fully Packed voting on items for the pool.

**Lesson:** Reddit's existing vote and comment behavior can become a game mechanic when the result changes the content or state of the game.

## Pattern G — Asynchronous multiplayer is a natural fit

Many Redditors will not be online at the same time. Shared boards, daily challenges, submitted levels, community voting, ghost runs, and persistent worlds let users participate at different times.

**Lesson:** You do not need real-time multiplayer to create a multiplayer experience. Asynchronous participation can be cheaper, more robust, easier to explain, and better aligned with feed-based discovery.

---

# 6. What appears to separate award winners from merely interesting projects

This is a design interpretation based on official award classifications, official event criteria, judge explanations, and project descriptions. It is not a numerical reconstruction of judging scores.

## 1. Winner projects tend to express their value very quickly
Oneline's one-line drawing rule, Emoji Charades' emoji clue, Sneakle's hidden-word swipe, SerpenTiles' tile matching, and BridgeDit!'s bridge-building goal are easy to demonstrate in a few seconds.

A long tutorial or complex menu can hide a good mechanic from a judge.

## 2. Their central mechanic is hard to confuse with another project
Sketchy Solutions is a drawing-and-invention prompt. Daily Dungeon turns Reddit comments into collective tabletop action. BridgeDit! is a bridge engineering puzzle. krawlings combines a virtual pet with social play and a level builder.

The player can explain the game's difference in one sentence.

## 3. The game gives Redditors a reason to look at other people's activity
A drawing is interesting because people guess it. A community level is interesting because someone else can play it. A pet is interesting because someone else can interact with it. A shared village is interesting because it changes as people contribute.

This is stronger than simply putting a high-score table below a single-player game.

## 4. The recurring loop is designed, not bolted on
A daily puzzle is a content structure. A pet that needs attention, a village that grows, a level pool that changes, or an evolving narrative can be a broader retention structure.

A streak counter alone is not a complete hook.

## 5. The game is easy to judge from the demo
The official briefs repeatedly tell developers to provide a public demo post and make the app self-explanatory. In some events, judging primarily evaluates community play through that post.

A project that is brilliant after 20 minutes but confusing during the first minute is at a disadvantage.

## 6. Technical sophistication is best when it serves the mechanic
Cattack! earned a Phaser award; Sneakle a GameMaker award; BlockRift a Kiro developer-experience award. Those are special categories. The main game awards still emphasize user experience, originality, community value, recurrence, or the quality of daily play.

Do not choose a technology first and invent a game to justify it.

## 7. Finish and reliability matter
The event briefs repeatedly ask for polished, tested, near-launch-ready experiences. A small game with a coherent visual identity and reliable state can be a better submission than a large game with unfinished screens or broken flows.

---

# 7. Important factors missing from the original five Markdown files

Your files are useful link inventories, but they do not capture all of the information needed to choose a strong game concept. Add these dimensions to your research.

## A. First-session experience
- Can someone understand the goal without reading the Devpost description?
- Is the first playable action visible immediately?
- Does a new user get a free, low-risk first attempt?
- Can someone finish a round in a short visit?

## B. The subreddit demo environment
- Is the demo subreddit public?
- Does the demo post contain a preloaded, playable example?
- Is the game understandable when a judge arrives without context?
- Are there enough example posts and contributions to avoid an empty-community impression?
- Does the app show what a new user can do next?

## C. Reddit integration depth
- Does a post create a game session or level?
- Do comments affect state or provide structured actions?
- Do votes change which content appears?
- Does flair represent achievements or roles?
- Can users challenge, remix, or respond to another user's creation?
- Does the game make sense in a particular subreddit?

A Reddit logo or avatar is not enough. The community should be part of the design.

## D. Content supply and freshness
- Who creates tomorrow's puzzle?
- How are community-created levels checked?
- What happens if nobody submits content?
- Is there a fallback daily challenge?
- How are stale or low-quality submissions handled?
- Can the game keep running if the original developer is unavailable?

## E. Social mechanics
- Is the game cooperative, competitive, or both?
- Can a player improve another player's experience?
- Is there a role for beginners and experts?
- Are contributions visible and credited?
- Can a community create a shared result?
- Can players participate asynchronously?

## F. Retention design
- What changes between visits?
- What can a returning user discover?
- Is there a meaningful long-term goal?
- Do user choices affect future content?
- Is progress social or merely personal?
- Does the game still feel rewarding without streaks?

## G. Mobile and accessibility
- Thumb-friendly controls and touch targets.
- Layout that fits the viewport without scrolling awkwardly.
- Readable text on small screens.
- Color-blind-friendly signals; do not rely on color alone.
- Keyboard support where useful.
- No hover-only interactions.
- Clear animation and sound controls.
- Test both desktop web and mobile rather than assuming one layout will work everywhere.

## H. Fairness and abuse resistance
- Can users spam submissions or votes?
- Can a user flood a level or content queue?
- Are duplicate submissions handled?
- Are leaderboards resistant to obvious cheating?
- Are voting windows and tie-breaks clear?
- Is user-created text or imagery moderated?
- Are player names, avatars, or comments displayed safely?
- Can moderators pause, remove, or reset problematic content?

## I. Technical reliability
- Persistence after refresh and across users.
- Stable daily reset logic and timezone handling.
- Graceful handling of slow network or failed assets.
- No overflow beyond the interactive-post viewport.
- Fast cold start.
- Efficient rendering on low-end mobile devices.
- No loss of user work after a reload.
- Error and empty states that guide the player.

## J. Presentation and submission package
- One-sentence concept pitch.
- Custom splash screen and clear visual identity.
- Short demo video showing the real game, not just a montage.
- README with controls, rules, and setup.
- Public app listing.
- Public demo subreddit and post.
- A seeded example with meaningful content.
- A quick route for judges to test the game's best feature.
- Source repository and implementation notes where required by the event.

## K. Product evidence
The original files contain project links and some video links, but not:
- Number of successful plays.
- Percentage of players who finish a first round.
- Percentage who return the next day.
- Number of user-created levels or puzzles.
- Number of unique contributors.
- Ratio of creators to players.
- Comment and vote activity around game posts.
- Crash / failure rate.

These metrics may not be required for every contest, but they help you test whether the hook actually works.

## L. Maintenance and community ownership
A game that gets attention during a hackathon can lose its appeal if no one maintains it. Ask:
- Can moderators configure the game?
- Can the community continue creating content?
- Is there an admin dashboard?
- Can daily puzzles be scheduled in advance?
- Can content be hidden or removed?
- Does the game have a reset or recovery procedure?

---

# 8. A practical design blueprint for your own entry

Do not start by building 20 features. Start by proving one excellent loop.

## Phase 1 — Pick a community-native problem or behavior
Choose a behavior that already exists in Reddit communities: sharing interpretations, creating challenges, solving puzzles together, building collections, voting on submissions, comparing strategies, or contributing to a shared world.

Avoid “a generic game, but with Reddit avatars.”

## Phase 2 — Define the core loop in one sentence
Use a template such as:

> A player does **[one clear action]**, which creates **[a contribution or result]** that another Redditor can **[solve, challenge, remix, vote on, or build upon]**.

If the sentence is difficult to explain, the mechanic may be too complicated for a feed-based game.

## Phase 3 — Add one meaningful community loop
Choose one:
- Players create levels for other people.
- Players contribute to a shared board or artifact.
- Players vote on what becomes tomorrow's content.
- Players challenge each other's results.
- Players collectively advance a shared world.
- Comments make decisions that change the next game state.

Do not add all six. One excellent social loop is better than six shallow ones.

## Phase 4 — Add a reason to return
Give users something new or changed on the next visit:
- A daily seed or puzzle.
- A new user-created level.
- A shared goal that has advanced.
- A community vote that has resolved.
- An evolving collection or world.
- A new round in a continuing story.

Use streaks and XP only as supporting feedback.

## Phase 5 — Make the demo self-contained
Seed the subreddit with a real example. The judge should:
1. Open the post.
2. Understand the game immediately.
3. Play without a developer explanation.
4. See another player's contribution or community state.
5. Know what to do next.

## Phase 6 — Polish the smallest complete version
Prioritize:
- One excellent first screen.
- A short tutorial or contextual instructions.
- Good controls on mobile and desktop.
- Save and resume.
- Error and empty states.
- One polished example post.
- A simple content moderation path.

## Phase 7 — Show the special category in the actual experience
If aiming for a special award:
- **UGC:** demonstrate a user-created contribution becoming playable content.
- **Retention:** show what changes on a return visit, not just a streak counter.
- **Mobile:** show real touch-first interaction.
- **Engine/tool award:** demonstrate the engine/tool enabling a feature that improves the game, rather than merely listing the engine.

---

# 9. A self-assessment scorecard for your prototype

This is an **independent design checklist**, not Reddit's official scoring rubric. Rate each item from 1 (weak) to 5 (excellent).

| Test | Question |
|---|---|
| Instant clarity | Can a new player understand the goal in 10–15 seconds? |
| Core mechanic | Is the main action satisfying and distinctive? |
| Originality | Is there a meaningful twist beyond a familiar clone? |
| Reddit fit | Does the community actually change or enrich the game? |
| Social consequence | Can one player's action matter to another player? |
| UGC quality | Can users create meaningful content that others play or use? |
| Recurrence | Is there a compelling reason to return? |
| Mobile UX | Are the controls and layout genuinely comfortable on a phone? |
| Polish | Is the demo stable, readable, responsive, and complete? |
| Demo readiness | Can a judge understand and play the best part without help? |
| Safety and moderation | Can the community handle spam, abusive content, and bad submissions? |
| Operations | Can the game keep running and publishing fresh content reliably? |

**Suggested internal gate:** Do not invest in expanding the game until Instant Clarity, Core Mechanic, Reddit Fit, Polish, and Demo Readiness are at least 4/5 in your own tests.

---

# 10. My recommendation

For a future Reddit game hackathon, I would build around a combination of three winning patterns:

1. **A short, highly understandable core mechanic** like the clarity of Oneline, Emoji Charades, Sneakle, or BridgeDit!.
2. **A community contribution loop** like Pixel Together, TinTen, krawlings, Fully Packed, Tankdit!, or Golfddit.
3. **A persistent or recurring consequence** like Hearthvale, Tower Race, Daily Dungeon, or the evolving surprise structure of Echoic.

The strongest opportunity is not to clone any one of these games. It is to create a new mechanic where:
- one person can contribute in seconds;
- another person can immediately play or react to that contribution;
- the community can see a shared outcome;
- the next visit has something fresh;
- and the entire experience feels natural inside a Reddit post.

A strong submission should feel like **a community activity that happens to be a game**, not a standalone game that happens to be hosted on Reddit.

---

# 11. Evidence and source register

## Official event briefs and winner announcements

1. **Fun and Games with Devvit Web — official winners**  
   https://developers.reddit.com/docs/blog/fun-and-game-hackathon-winners

2. **Games with a Hook — official winners**  
   https://www.reddit.com/r/Devvit/comments/1vfog10/games_with_a_hook_hackathon_winners/

3. **Games with a Hook — event brief and criteria**  
   https://redditgameswithahook.devpost.com/

4. **Community Games Challenge — event brief**  
   https://communitygames2025.devpost.com/

5. **Community Games Challenge — official winners**  
   https://communitygames2025.devpost.com/updates/40100-announcing-the-community-games-challenge-winners

6. **Games and Puzzles — event brief and judging criteria**  
   https://redditgamesandpuzzles.devpost.com/

7. **Games and Puzzles — official winners**  
   https://www.reddit.com/r/Devvit/comments/1hvz8s8/announcing_the_games_and_puzzles_hackathon_winners/

8. **Daily Games — event brief and judging criteria**  
   https://redditdailygames2026.devpost.com/

9. **Daily Games — official winners**  
   https://www.reddit.com/r/Devvit/comments/1rffubl/announcing_the_reddit_daily_games_hackathon/

10. **Games with a Hook — Reddit staff explanation of judging and Reddit-native fit**  
    https://www.reddit.com/r/Devvit/comments/1vfog10/comment/p1xlatp/

## Project descriptions consulted

Project pages were linked from the five supplied Markdown inventories and the associated Devpost galleries. The most useful detailed examples for further study are:

- Oneline — https://devpost.com/software/oneline-nr4l1c
- Tankdit! — https://devpost.com/software/tankdit
- Exquisite Deck — https://devpost.com/software/exquisite-deck
- BlockJam — https://devpost.com/software/blockjam-a-community-powered-puzzle
- Training Data Microgames — https://devpost.com/software/training-data-microgames
- Colorwar — https://devpost.com/software/colorwar-vpak9h
- Wordpaths — https://devpost.com/software/wordpaths
- Out Floop — https://devpost.com/software/out-floop
- MiceMazeRace — https://devpost.com/software/micemazerace
- Wreflecto — https://devpost.com/software/wreflecto-daily-word-square-game
- Sketchy Solutions — https://devpost.com/software/sketchy-solutions
- Cattack! — https://devpost.com/software/cattack
- TinTen — https://devpost.com/software/tinten
- Gradient Descent — https://devpost.com/software/gradient-descent-1hjez6
- Miirps — https://devpost.com/software/miirps
- Left for Loot — https://devpost.com/software/left-for-loot
- Myndrot — https://devpost.com/software/myndrot
- Echoic — https://devpost.com/software/echoic
- Hearthvale — https://devpost.com/software/hearthvale
- Delta-V Racing — https://devpost.com/software/delta-v-racing
- Tower Race — https://devpost.com/software/tower-race
- PixelSandbox — https://devpost.com/software/pixelsandbox
- Avatar Arena — https://devpost.com/software/avatar-battler
- Skyscrabbel — https://devpost.com/software/skyscrabbel
- Iso Realms — https://devpost.com/software/iso-realms
- HexIsles — https://devpost.com/software/hexisles
- Thread Square — https://devpost.com/software/thread-square
- RES-9000 — https://devpost.com/software/res-9000
- Stonefall — https://devpost.com/software/stonefall
- Emoji Charades — https://devpost.com/software/emoji-charades
- PoppedCorn — https://devpost.com/software/poppedcorn-word-game-to-guess-blockbuster-from-cryptic-plot
- Word Trail Game — https://devpost.com/software/word-trail-game
- Pixel Together — https://devpost.com/software/pixel-together
- N_0V1 — https://devpost.com/software/n_0v1
- Laddergram — https://devpost.com/software/laddergram
- Daily Dungeon — https://devpost.com/software/daily-dungeon
- Fingerholers — https://devpost.com/software/fingerholers
- Suspicious Skyscraper — https://devpost.com/software/suspicious-skyscraper
- Story Stitch — https://devpost.com/software/story-stitch
- Quiz Rush — https://devpost.com/software/quiz-rush-ajeync
- BridgeDit! — https://devpost.com/software/bridge-dit
- Sneakle — https://devpost.com/software/sneakle
- SerpenTiles — https://devpost.com/software/serpentiles
- krawlings — https://devpost.com/software/krawlings
- Monster Dating — https://devpost.com/software/monster-dating
- Quipit — https://devpost.com/software/quipit
- ModDesk 98 — https://devpost.com/software/moderator-please
- Fully Packed — https://devpost.com/software/fully-packed
- Just Meme It — https://devpost.com/software/just-meme-it
- Iso Chess — https://devpost.com/software/iso-chess
- XO Math Puzzles — https://devpost.com/software/xo-math-puzzles

**Source-quality note:** Some project links in the supplied inventories were already marked “not verified,” and some games do not expose a dedicated public subreddit or YouTube demo. A missing link is not proof that the project lacks a playable build; it means the route could not be confirmed from the supplied source inventory.
