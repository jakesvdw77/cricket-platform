import type { MyResultRow } from '../../../../api/meResultsApi'
import { countNewResults } from '../homeLastVisit'
import { resultBanner, resultPath } from '../resultsFormat'
import { dayOf } from '../tickerSources/sourceUtils'
import { withFromHome } from './homeTypes'
import type { HomeBuilder } from './homeTypes'

// docs/specs/162 rule 9: the newest result the Hub already shows (Show In Player Hub only), with "N new" since the last visit on this device.
export const latestResultCard: HomeBuilder<MyResultRow[]> = (rows, input) => {
  let newest: MyResultRow | null = null
  let newestTime = Number.NEGATIVE_INFINITY
  for (const row of rows) {
    const time = dayOf(row.matchDate)?.getTime()
    if (time !== undefined && time > newestTime) {
      newest = row
      newestTime = time
    }
  }
  if (!newest) return null
  const fresh = countNewResults(rows, input.anchor)
  return {
    id: 'latestResult',
    kind: 'latestResult',
    tone: 'quiet',
    kicker: 'Latest Result',
    chip: fresh > 0 ? `${fresh} new` : undefined,
    headline: resultBanner(newest),
    detail: `${newest.homeName} ${newest.homeScore} v ${newest.awayName} ${newest.awayScore}`,
    accent: 'win',
    to: withFromHome(resultPath(input.playerKey, newest.matchId)),
  }
}
