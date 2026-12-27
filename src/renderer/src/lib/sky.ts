/** The app's backdrop follows the real time of day, in the same colours as the website. */
export function skyNow(hour = new Date().getHours()) {
    const [top, bottom] = hour < 5 || hour >= 21 ? ['#031619', '#0a333b']
        : hour < 11 ? ['#0a3d4a', '#b35a2e']
        : hour < 17 ? ['#0a5666', '#1d7f86']
        : ['#0b3542', '#a8421f'];
    return `linear-gradient(165deg, ${top}, ${bottom})`;
}
