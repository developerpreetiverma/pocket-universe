# Pocket Universe

A quiet sliding puzzle with planets instead of numbers. Two matching planets become a bigger one: pebble, moon, desert, ocean, all the way up to a sun. Two suns make a whole galaxy.

Try it live: https://developerpreetiverma.github.io/pocket-universe/

Made by [@commerce2coding](https://www.instagram.com/commerce2coding/) with Three.js and Vite.

## Run it

You need [Node.js](https://nodejs.org/) 20 or newer.

    npm install
    npm run dev      # http://localhost:5320
    npm test         # checks the rules of the game
    npm run build    # static site in dist/, works on any static host

## How to play

Press the arrow keys or WASD, or swipe on a phone. Every planet slides as far as it can, and two of the same kind merge. After each move a new pebble or moon appears. Make the 2048 galaxy to win, then keep going if you like.

**Z** or the Undo button takes back a move. The game saves itself in your browser, so you can close the page and come back.

Every planet is painted live by a shader. There are no image files in this project.

| To change | Look in |
| --- | --- |
| Planet names, colours and sizes | `LEVELS` in `src/planets.js` |
| How planets, stars and galaxies are painted | the shaders in `src/planets.js` |
| The sky, the glass board, slides and sparks | `src/scene.js` |
| The notes you hear | `src/sound.js` |
| The rules | `src/board.js` |
| Words, buttons and endings | `index.html` and `src/main.js` |

## Credit

Inspired by [2048](https://github.com/gabrielecirulli/2048) by [Gabriele Cirulli](https://github.com/gabrielecirulli), released under the MIT licence. 2048 is itself based on 1024 by Veewo Studio and on Saming's 2048, and is close in spirit to Threes by Asher Vollmer.

The code, artwork and sounds here were written separately. Nothing was copied from the original project.
