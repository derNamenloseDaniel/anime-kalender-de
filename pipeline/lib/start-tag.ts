/** Der späteste Tag, den ein Japan-Start (`JJJJ`, `JJJJ-MM`, `JJJJ-MM-TT`) noch haben kann. */
export const spaetesterTag = (jpStart: string): string => (jpStart.length === 4 ? `${jpStart}-12-31` : jpStart.length === 7 ? `${jpStart}-31` : jpStart)
