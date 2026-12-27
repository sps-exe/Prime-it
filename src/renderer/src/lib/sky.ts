/** The app's backdrop follows the real time of day, in the same colours as the website. */
export function skyNow(hour = new Date().getHours()) {
    const [top, bottom] = hour < 5 || hour >= 21 ? ['#0a0520', '#2a1158']
        : hour < 11 ? ['#2a1267', '#a8327a']
        : hour < 17 ? ['#1c2bc4', '#6a35e8']
        : ['#4a149a', '#c2246b'];
    return `linear-gradient(165deg, ${top}, ${bottom})`;
}
