/** Shows **bold**, _slanted_, ~~crossed~~ and "- " dots instead of the raw marks. */
export function Note({ text }: { text: string }) {
    return (
        <>
            {text.replace(/^- /gm, '• ').split(/(\*\*[^*\n]+\*\*|~~[^~\n]+~~|(?<![A-Za-z0-9])_[^_\n]+_(?![A-Za-z0-9]))/).map((part, i) => {
                if (part.startsWith('**') && part.endsWith('**')) return <b key={i}>{part.slice(2, -2)}</b>;
                if (part.startsWith('~~') && part.endsWith('~~')) return <s key={i}>{part.slice(2, -2)}</s>;
                if (part.length > 2 && part.startsWith('_') && part.endsWith('_')) return <i key={i}>{part.slice(1, -1)}</i>;
                return part;
            })}
        </>
    );
}
