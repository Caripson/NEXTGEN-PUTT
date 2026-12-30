import { mountGame } from './app'
import { en } from './lang/en'
import { sv } from './lang/sv'
import { screenEntry } from './premiere/film'
import { preferences } from './storage/preferences'

// Keep the full URL for the game to open behind the film, including room
// codes and shared courses. The guide's Play button has its own click gesture.
const prefs = preferences()
screenEntry(prefs.language === 'sv' ? sv : en, prefs, 'link')
mountGame()
