# Playing NEXTGEN PUTT

Choose the globe on the welcome page or the main menu to switch between Swedish and English. On the main menu, tap the speaker to mute. The audio context starts on user interaction. Settings also has separate sliders for effects and ambience, graphics presets, aim aids, reduced motion and credits.

The [welcome page](https://caripson.github.io/NEXTGEN-PUTT/) has a practice putt, course gallery and editable examples. Use [the direct link](https://caripson.github.io/NEXTGEN-PUTT/play/) to go straight to the main menu. On the practice green, pull the ball down to charge and move sideways while holding it to change the angle. A leftward pull also works on the horizontal green. Drag back to the starting point to cancel. You can also use Aim, Power and Putt. The practice green runs the game solver in isolation and leaves your saved round alone. In [More holes made with Course Studio](https://caripson.github.io/NEXTGEN-PUTT/#bonus), tap a thumbnail for match setup, **Edit** for a new local copy or the download arrow for the original file.

## At the ball

| Action | Touch | Mouse or keyboard |
| --- | --- | --- |
| Aim | Drag sideways on the scene | Drag or use ← and → |
| Fine aim | Tap the two arrows for steps of 0.2° | Click the arrows |
| Aim while charging | Hold the ball and slide sideways | Move sideways with the mouse button down |
| Putt | Pull the ball back and release | Drag the ball or hold and release Space |
| Cancel | Move back to the start of the drag | Return to zero or press Escape |
| Inspect | Move two fingers, pinch to zoom | Shift-drag or right-drag, wheel to zoom |
| Cycle shot, overview and top views | Camera button | C |
| Reset view | Target button | R |
| Pause | Pause button | Escape |

**Pull back for power. Move sideways for aim.** Hold the ball and pull down. Move your hand left to send the putt right, or right to send it left. Hold the same depth to keep your power. Move straight up or down to change power again without changing your new angle. Release to putt. The camera holds still and the white arrow shows where the ball will go. In an overhead view you can also pull back along the aim line and steer across it.

The guide dots ahead of the ball fill and widen as you charge. The first 60% light up mint, then gold up to 83% and coral at the top. When you pull the ball, the ring around the arrow shows the same power in 20 segments. Each segment spans five percentage points and fills gradually. You can read it even when the entire hole fits on the screen. The ball's rolling distance depends on slope, material, banks and wind. Turning off the aim guide hides the dots and leaves the ring, angle and percentage. See [the same pull at two angles](WORKSHOP.md#sikta-och-ladda-i-samma-drag).

For a small correction, keep half the ring lit and move sideways until the angle changes by one degree. The first three CSS pixels sideways with a mouse or seven by touch leave your aim unchanged. If you tend to overshoot, try **Settings → Controls → Aim sensitivity** at 50%. [Measured examples](QA-1.2.md#finjustera-med-musen).

Short pulls give finer control. The first 9 CSS pixels backwards are neutral. A tap, returning to zero, a second touch, lost contact, rotation or switching away cancels the putt and restores the original angle. The side handle still charges on its own.

Choose **Power + button** in settings to use a slider and separate strike button. The minus and plus buttons change power by 0.1 percentage point at a time. Keyboard arrows do the same when the slider has focus. Each player keeps their slider setting for the current hole in this session. It starts at 48% on a new hole, a fresh challenge attempt or after a reload. Swap sides if desired. Keyboard shortcuts yield to form fields and a focused button keeps its usual Space behaviour.

Wind readings are metres per second. The arrow shows the direction of travel relative to the view. Wind matters most during jumps. The short guide traces the deck. A small flag at the side of the screen points towards an off-screen cup when assistance is enabled. Select bank assistance to estimate the first rebound. In overview and top view a white ring marks your ball and a coral ring identifies the cup. The camera fits the course between the visible controls. An overview helps align takeoff and landing on the final two holes. A moving windmill is easiest to time with the shadow of a blade.

## Check performance on this device

In **Settings → Game**, turn on **Measure frame times**. Play a few shots, pause and return to the same setting. It shows average fps, sample count, the 95th percentile and the longest frame interval. It includes aiming and moving shots and excludes loading, handoffs, menus, paused time and replay playback.

**Export frame times** downloads the last 1,800 measurements as JSON with the effective graphics level, viewport, rendering size and course environment per interval. It contains no player or custom hole names. The switch is off by default. Turning it off or reloading clears the in-memory sample. Use **Reset measurement** to start a new comparison.

## On one device

Quick Play starts on Last Light in Krabi, then remembers the last hole. On the original holes you have five seconds on the results screen before the next tee. Krabi leads to Tylösand. Choose **Next hole** to leave immediately or **Stay here** to look at the result and play again. Interacting with the scorecard or hiding the tab also stops the countdown. You can disable **Settings → Game → Auto-advance to next hole**.

For a group, choose Local Match, select a single hole, three, nine or a playlist and choose the participants on the same screen. World Tour runs from Tylösand to Krabi. The group moves on together after seven seconds on the scorecard between holes. The last result stays open. Playoffs, practice challenges and editor tests stay under manual control.

Rotate the ball preview by dragging. Colour and pattern have no physical effect. At least one person plays. Each computer has an independent difficulty from Rookie through Master. The speed control shortens the computer presentation.

Everyone takes one stroke in turn and retains their own lie. Pass the device at the ready screen. The wind and moving obstacles restart from equal conditions for the same stroke number. Handoffs, pauses and replays stop the match clock. Water or a fall adds one penalty to the stroke and restores the last legal position. A technical recovery adds no penalty. Eight is the maximum including penalties. The lowest score begins the next hole with stable order for ties. Lowest total wins. Tied leaders can share the win or play off.

The scorecard keeps names, totals and the difference to par visible. On small screens and long playlists, use the arrows or the hole selector to review earlier holes. Scroll the table vertically to compare a large group. An asterisk marks a hole closed at the stroke limit.

**Continue round** resumes a local save. Each confirmed shot is journalled before flight. If interrupted, its command can be run again from the recorded start with a single score entry. The round includes a copy of the exact hole revision in use.

## Build a first hole

See [the full illustrated walkthrough](WORKSHOP.md) for a step-by-step build and a test of the Pendelbron timing window.

Use the [guided build](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=learn). Tap three numbered points or draw a continuous path, then choose **Apply**. Paint palms beside the rail, continue to 3D and choose a gate. Test the result directly or open **All tools**. For a different starting layout, use [Quick build](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=build). Look for the tool guide in the editor or press **?**.

To practise on a ready-made green, choose **Course Studio → First putt**. Select the cup and drag it to another flat patch of green. Use a turquoise socket to extend the track, or place a rail from the kit. **Environment** changes the location and wind. **Checks** lists any problems. Tap an item to centre the part. Press **Playtest** to putt or use the CPU icon for a Master test. Returning to Studio keeps the camera, selected part and undo history. Use **Last shot** to compare the trace with your design. On small screens the button is next to Undo and Redo.

A successful run stores the seed and release commands in the local version. Open **Checks** to see them. Changing the geometry or wind requires a fresh test. The browser keeps up to 18 earlier snapshots per hole under **Versions**. **Share link** makes a snapshot anyone with the link can open, play or copy. No course is uploaded. Large designs can use **Export**, which downloads the same open format. **Import** always creates a separate copy. You can also choose any original in **World Tour** from Studio and select **Remix**.

When a palm, house or other scenery sits between a close camera and the ball, the foreground decoration is cut away in the aiming and cup views. Its shadow and reflections remain. The full model is still visible in the editor. Rails and playable gates keep their collision shapes.

Search **Parts** by name or filter by category. Choose **Palm** and tap the plan for one tree. Toggle **Brush** and drag to plant several in a row. One undo removes the whole stroke. Each tree can still be moved separately. **Environment → Show scenery on plan** or D toggles decoration visibility while laying out the track. 3D inspection and play always show the finished scene. Use **Cave**, **Pyramid passage** or **Castle gate** over an existing lane to make a physical passage. A decorative pyramid or castle has no collision.

**Environment** has 12 landscapes and 6 atmosphere options. The weather effects are visual and audible. Wind remains a separate physical setting. The three workshop templates are editable in full. Download them from the welcome page or open them directly. The [module guide](EXTENDING.md) describes the code and the `npm run holecheck` command for repeating a recorded verification.

## Keep a shot

Select Replays for the latest highlights and favourites. Try the follow or cup camera and slow motion. A highlight's **Beat That Shot** resets its ball, wind, light and obstacle timing for a separate attempt. The original trace is shown after the attempt. Hand over to the next player or leave the challenge without changing the saved result.

Storage is local to the browser and site. A private window, a quota failure or clearing site data can remove saves. If the warning appears, keep the page open and export important courses and playlists immediately. There are no cloud accounts.
