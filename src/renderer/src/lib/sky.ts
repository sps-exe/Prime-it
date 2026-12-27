/** The app's backdrop follows the real time of day, in the same colours as the website. */
export function skyNow(hour = new Date().getHours()) {
    // Teal only: blending it with orange turns brown.
    const [top, bottom] = hour < 5 || hour >= 21 ? ['#061f22', '#0c3438']
        : hour < 11 ? ['#0e4a50', '#17656a']
        : hour < 17 ? ['#0d525c', '#156b72']
        : ['#0b3a42', '#10505a'];
    return `linear-gradient(165deg, ${top}, ${bottom})`;
}
