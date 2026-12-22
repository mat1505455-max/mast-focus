// Grounding tasks. Trauma-informed: no eyes-closed or recall prompts, and every breath hold is gentle and optional.
// { text } is a plain task. Add durationSeconds for a timed one, or phases + cycles for a breathing pacer (see pacer.js).
(function (root) {
    const MF = root.MF = root.MF || {};

    const TASKS = [
        {"text":"Find 3 blue objects in the room. Let your eyes rest on each one for a moment."},
        {"text":"Drink a glass of cold water, slowly. Notice the temperature in your mouth and throat."},
        {"text":"Name 5 things you can see, 4 you can touch, and 3 you can hear."},
        {"text":"Hold something cold or textured, like a cold glass or a piece of fabric. Notice exactly how it feels."},
        {"text":"Stand up, stretch your arms overhead, and sit back down."},
        {"text":"Press your feet firmly into the floor for 10 seconds. Feel the ground hold you.","durationSeconds":10},
        {"text":"Roll your shoulders back 5 times, slowly."},
        {"text":"Splash cool water on your face or wrists."},
        {"text":"Put the phone face down on the table for 1 minute.","durationSeconds":60,"label":"Phone down"},
        {"text":"Look out of a window, or at the farthest point in the room, for 30 seconds.","durationSeconds":30},
        {"text":"Sit tall and let your shoulders drop away from your ears."},
        {"text":"Gently roll your neck from one side to the other, once each way."},
        {"text":"Unclench your jaw and let your tongue rest softly in your mouth."},
        {"text":"Shake out your hands for 10 seconds, like you're flicking off water.","durationSeconds":10},
        {"text":"Stand up and reach one hand toward the ceiling, then the other."},
        {"text":"Wiggle your toes inside your shoes or socks."},
        {"text":"Lean back in your chair and let it hold your weight."},
        {"text":"Stretch your fingers wide, then let them relax. Repeat 3 times."},
        {"text":"Tilt your head so one ear moves toward your shoulder, then switch sides."},
        {"text":"Fold your arms across your chest in a gentle self-hug for 15 seconds.","durationSeconds":15},
        {"text":"Look at something far away and let your eyes soften for 20 seconds.","durationSeconds":20},
        {"text":"Blink slowly 10 times."},
        {"text":"Rub your palms together until they're warm, then rest them on your cheeks."},
        {"text":"Slowly trace the edge of a window or door frame with your eyes."},
        {"text":"Look left, then right, then up, then down, slowly, without moving your head."},
        {"text":"Run your hands under cool or warm water and notice the temperature change."},
        {"text":"Hold a warm mug with both hands. Notice the warmth in your palms."},
        {"text":"Press your palms together firmly for 10 seconds, then release and notice the tingling.","durationSeconds":10},
        {"text":"Touch the surface nearest to you. Is it smooth, rough, warm, or cool?"},
        {"text":"Rest a hand on your chest or belly and feel it move."},
        {"text":"Put on a sweater or blanket, or take one off, whichever feels better."},
        {"text":"Rub a piece of fabric between your fingers. Notice its texture."},
        {"text":"Find something soft nearby and touch it for a moment."},
        {"text":"Breathe in through your nose, then let a long, slow breath out through your mouth.","phases":[{"label":"Inhale","seconds":4,"type":"in"},{"label":"Exhale","seconds":6,"type":"out"}],"cycles":3},
        {"text":"Let each exhale be a little longer than the inhale, 4 times.","phases":[{"label":"Inhale","seconds":4,"type":"in"},{"label":"Exhale","seconds":5,"type":"out"}],"cycles":4},
        {"text":"Breathe out slowly, as if you were cooling a hot drink.","phases":[{"label":"Inhale","seconds":3,"type":"in"},{"label":"Exhale","seconds":6,"type":"out"}],"cycles":4},
        {"text":"Take 3 easy breaths and notice where the air moves in your body.","phases":[{"label":"Inhale","seconds":4,"type":"in"},{"label":"Exhale","seconds":4,"type":"out"}],"cycles":3},
        {"text":"Let out one big sigh, out loud if you like."},
        {"text":"Name 3 things you can see that have straight edges."},
        {"text":"Listen for the farthest sound you can hear, then the nearest one."},
        {"text":"Name 2 things within reach that you're glad to have."},
        {"text":"Run a fingertip along something with a texture you like."},
        {"text":"Say where you are, in one simple sentence."},
        {"text":"Say your name and today's date, quietly."},
        {"text":"Take a sip of something and notice its taste and temperature."},
        {"text":"Walk to another room slowly and notice each step."},
        {"text":"Notice any scent in the air around you, or just the feeling of the air on your skin."},
        {"text":"Find three round objects around you."},
        {"text":"Rest your hands on your thighs and feel their weight."},
        {"text":"Box breathing: in for 4, pause for 4, out for 4, pause for 4. Repeat 3 times. Skip the pauses if they don't feel comfortable.","phases":[{"label":"Inhale","seconds":4,"type":"in"},{"label":"Hold","seconds":4,"type":"hold","optional":true},{"label":"Exhale","seconds":4,"type":"out"},{"label":"Hold","seconds":4,"type":"hold","optional":true}],"cycles":3},
        {"text":"4-7-8 breathing: in through your nose for 4, hold gently for 7, out slowly through your mouth for 8. Do 3 rounds, and shorten the hold if it feels strained.","phases":[{"label":"Inhale","seconds":4,"type":"in"},{"label":"Hold","seconds":7,"type":"hold","optional":true},{"label":"Exhale","seconds":8,"type":"out"}],"cycles":3},
        {"text":"Physiological sigh: a double inhale through your nose (a big one, then a small top-up), then a long, slow exhale through your mouth. Repeat 3 times.","phases":[{"label":"Big inhale","seconds":2,"type":"in","scale":0.85},{"label":"Small top-up inhale","seconds":1,"type":"in"},{"label":"Long exhale","seconds":6,"type":"out"}],"cycles":3},
        {"text":"Even breathing: in for 5 and out for 5, easily, for about a minute.","phases":[{"label":"Inhale","seconds":5,"type":"in"},{"label":"Exhale","seconds":5,"type":"out"}],"cycles":6},
        {"text":"Longer exhale: in for 4, out for 6. Repeat 5 times.","phases":[{"label":"Inhale","seconds":4,"type":"in"},{"label":"Exhale","seconds":6,"type":"out"}],"cycles":5},
        {"text":"Triangle breathing: in for 4, a gentle pause for 4, out for 4. Repeat 4 times, and skip the pause if you'd rather.","phases":[{"label":"Inhale","seconds":4,"type":"in"},{"label":"Hold","seconds":4,"type":"hold","optional":true},{"label":"Exhale","seconds":4,"type":"out"}],"cycles":4},
        {"text":"Humming breath: breathe in through your nose, then hum softly as you breathe out. Repeat 4 times.","phases":[{"label":"Inhale","seconds":4,"type":"in"},{"label":"Hum softly","seconds":6,"type":"out"}],"cycles":4},
        {"text":"Straw breathing: in through your nose for 2, then out through pursed lips for 4, as if blowing through a straw. Repeat 5 times.","phases":[{"label":"Inhale","seconds":2,"type":"in"},{"label":"Exhale","seconds":4,"type":"out"}],"cycles":5},
        {"text":"Find 3 things in your favorite color. Let your eyes rest on each one."},
        {"text":"Find 3 green things in the room. If colors are hard to tell apart, go with whatever looks closest."},
        {"text":"Find the brightest color in the room and rest your eyes on it for 10 seconds.","durationSeconds":10},
        {"text":"Find one red thing, one yellow thing, and one blue thing, and rest your eyes on each for a moment."}
    ];

    let last = -1;
    function randomTask() {
        let i;
        do { i = Math.floor(Math.random() * TASKS.length); } while (i === last);
        last = i;
        return TASKS[i];
    }

    MF.tasks = { TASKS, randomTask };
})(globalThis);
