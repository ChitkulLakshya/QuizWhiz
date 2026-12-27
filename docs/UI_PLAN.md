# UI plan

One rule decides every screen: **show the one thing the person needs now, and put it where their hand or eye already is.**

## What does not change

Scoring, timing, question picking, the live game engine, the database and its rules. This work touches layout, styling, wording and motion only.

## The look

| | Rule |
| --- | --- |
| Colour | The existing theme: near-black, white, lime, magenta. Lime means "do this" or "right". Magenta means "wrong" or "hurry". Everything else is white at different strengths. |
| Boxes | No cards around content. Space and one thin line separate things. |
| Type | One family, Space Grotesk, medium weight. Size does the work. |
| Buttons | One lime button per screen. Others are quiet. Flat and rounded, and they shrink slightly when pressed. |
| Icons | Only where a word doesn't fit, plus the four answer shapes. |
| Motion | Only to explain a change: an answer locking, a score counting, a panel opening. Nothing loops. All of it is off when the device asks for reduced motion. |

## Phone and laptop positions

A phone is held in one hand, so actions sit at the bottom. A laptop is wide and has a keyboard, so the screen splits in two and shows key hints. A host's laptop is usually on a projector, so its text is much larger.

| Screen | Phone | Laptop |
| --- | --- | --- |
| Menu | Bar at the bottom, four items; settings top right | Words along the top |
| Home, opening | Big screen on top, real answer buttons under the thumb | Words on the left; tilted big screen with a phone in front on the right |
| Home, how it works | Swipe sideways through four steps | Screen stays put while the steps scroll past |
| Home, topics | Compact words with counts | Very large words; the count appears beside them |
| Play | One column of rows, groups as a swipeable strip | Title, search and groups fixed on the left; topics on the right |
| Topic options | Sheet from the bottom edge | Window in the centre |
| Join | Code boxes and button at the top, clear of the keyboard | Centred, large code boxes |
| Question (player, practice) | Question in the space above, four full-width answers at the bottom | Question on the left, answers on the right with key hints |
| Question (host) | Same as a player, with the answer count | Very large question on top, answers two by two below |
| Your result | Colour fills the top of the screen, ranking below | Colour fills the left half, ranking on the right |
| Lobby (host) | Code, then players, Start fixed at the bottom | Code and QR on the left, players on the right |
| Your quizzes | Stacked rows, New quiz fixed at the bottom | One line per quiz, New quiz top right |
| Settings, sign in | One column | Heading on the left, controls on the right |

## Where the ideas come from

Rebuilt in our own code and style. No code is copied and no package is added.

| Idea | Seen in | Used for |
| --- | --- | --- |
| Arrow that moves on hover | Magic UI, Interactive Hover Button | Main buttons |
| Numbers that count up | Magic UI, Number Ticker; Motion Primitives, Sliding Number | Topic counts |
| Soft fade as a section arrives | Magic UI, Blur Fade | Home sections |
| Marker that slides to the current item | Motion Primitives, Animated Background | Phone menu, choice buttons |
| One frame whose content changes | Motion Primitives, Transition Panel | How it works |
| Panel that rises from the edge | Cult UI, Family Button | Topic options on a phone |
| Card that leans toward the pointer | React Bits, Tilted Card | Home opening on a laptop |

21st.dev is a shop window for many authors with different licences, so it is for browsing only.

## Home page

The visitor plays before they read. They answer on the phone (their own phone, on a phone) and the big screen reacts, which is the whole product in one tap. It is drawn with ordinary page elements tilted in 3D, not a 3D engine: the text stays sharp, the answers work with a keyboard, and nothing extra downloads.

It claims only what works today. Developer practice and repository quizzes join the page when they exist.

## Checks

Unit tests, type check, both builds, full browser games on phone and laptop, no sideways scroll from 320 to 1920 pixels, keyboard only, reduced motion.
