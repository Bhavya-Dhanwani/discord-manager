// level grows with the square root of XP, so each level takes longer than the one before
function levelFor(xp: number) {
    return Math.floor(Math.sqrt(xp / 100));
}

export default levelFor;
