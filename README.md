# Taskies

A finished local prototype for long-term, easy-to-postpone tasks. Each task is a creature on a quiet wall. Letting it out through the window is how you mark it done.

## What the app does

1. Begin on the welcome screen, then name the first taskie in the add field on the wall.
2. Add more by name with the plus. Each one appears and wanders on the wall.
3. Let one out by dragging it to the window, or press **Let one out** and choose it. It turns bright and steps outside.
4. Look outside through the window and find it there. Hover it to move it back to the wall.
5. Moss grows on wall taskies that have been sitting: stage 1 at 3 minutes, stage 2 at 6, stage 3 at 9. Letting one out clears the moss.

## Principles

1. **Pick one for me.** When someone cannot find a place to start, this button chooses a taskie and highlights it.
2. **Letting a taskie out is the reward.** The window opens, the creature turns bright, and it stays outside so finished work remains visible. It is not a streak, a score, or the only reason to do the task.
3. **Sitting is allowed.** Moss shows a task has been waiting. The creature can still be let out. Moss clears on the way out and the bright color shows. The page does not show a day count or treat the wait as failure.
4. **The wall stays calm.** Unfinished creatures are soot-dark and move slowly. There are no notifications, badges, or alarms. Names stay short: no date, duration, importance, effort, or category. Dated work stays in Google Calendar.
5. **The name stays readable.** Moss drawings do not cover the name. Overlapping taskies slide apart so names stay visible.
6. **Naming is quick.** A short name puts the creature on the wall. A `?` tutorial walks through add, release, the window, Pick one for me, and Let one out.

## The scene

**Welcome.** The closed wall, the title, and Begin. Begin opens the wall with the add field ready for the first name.

**The wall.** Stone, dim, with a closed window in the center. Taskies wander. The plus sits at the bottom center. **Pick one for me** and **Let one out** sit along the bottom. A short hint explains drag-to-complete and double-click to remove.

**Outside.** The landscape beyond the window. Freed creatures are there in their bright colors. Hover one for **Move back to Wall**. **View Wall** returns.

### How a creature gets out

1. Grab a taskie and pull it toward the window, or press **Let one out** and choose its name. That choice walks it to the window.
2. Near the glass, the window opens.
3. On drop, the creature shifts from soot-dark to its color and steps through.
4. The window closes. The creature is gone from the wall and present outside.

Color is assigned when the creature is created, cycling `0`, `1`, `2` (pink, green, and a hue-shifted green). It stays hidden until release. Color only tells creatures apart.

Double-click a taskie and confirm to remove it. The dialog shows the task name.

### Moss

Three drawings replace the soot body: a light coat, then patches, then a thick coat. The name stays visible. Moss is not an alarm and it shows no day count.

Moss advances on its own every 3 minutes while the taskie is on the wall, up to stage 3. Returning a taskie to the wall resets the timer. Hover a wall taskie and press `M` to advance one stage by hand. That control is unlabeled. Do not mention it to participants.

## Usability study

Say that dated work and detailed info stay in their Google Calendar. Ask for long-term or easy-to-postpone tasks, not homework and not dated work.

This is the welcome screen of Taskies. It keeps track of longer-term todo items. Create, complete, and remove your items. As you go, say what is clear and what is confusing.

If they get stuck, walk this list:

1. Add three long-term or easy-to-postpone tasks by name only.
2. Find a place to start. If they stall, point them to **Pick one for me**.
3. Let one creature out through the window, or with **Let one out**.
4. Look outside, find the freed creature, then return to the wall.
5. Leave the others on the wall. Moss appears on its own every 3 minutes. If it has not appeared yet, press `M` on one. Ask how that looks and feels.
6. Let the mossy creature out. Note whether moss clearing reads as relief, guilt, or nothing much.

Afterward:

- Did the wall feel calm or empty with a handful of creatures?
- Did naming without date, duration, importance, effort, or category feel less overwhelming?
- Did letting a creature out feel like enough of a reward to help them start?
- Did moss feel like a nudge, like guilt, or like stress? If stress, would they turn something like that off?

Clear `localStorage` between participants to show the welcome screen again.

## Build

Vite, React, and TypeScript. [Motion](https://motion.dev) handles grabbing a creature, opening the window, and the color shift on release. CSS handles the slow walk. Creature, moss, wall, and landscape art are PNG. The name stays HTML on top of the drawing. The task list is saved with `localStorage`. There is no server.

The prototype runs locally only. It is not deployed.

A task stored in the browser has:

- `id`
- `name`
- `color`: `0`, `1`, or `2`
- `place`: `wall` or `outside`
- `moss`: `0`, `1`, `2`, or `3`
- `wallSince`: when it last started sitting on the wall (moss grows from this)

```
index.html
package.json
tsconfig.json
vite.config.ts
art/
  taskies/              creature, colors, moss drawings
  backgrounds/          wall, window, landscape
src/
  main.tsx              mounts the page
  App.tsx               wall or outdoor view, task list, moss timer, M key
  types.ts              the fields above
  storage.ts            load and save the list
  styles.css            wall, wander, window, outdoor scene
  components/
    Welcome.tsx         title and Begin
    Wall.tsx            stones, window, plus, Pick one for me, Let one out
    Taskie.tsx          creature, name, moss, drag, remove confirm
    Outdoor.tsx         landscape, freed creatures, View Wall
    HelpButton.tsx      ? tutorial
  assets/               copies the app actually loads
```

`npm install`, then `npm run dev` and open http://localhost:5173. `npm run build` type-checks and writes a static build into `dist/`.

Drag momentum is off. A creature stops where it is dropped, so a release near the glass does not slide past the window.
