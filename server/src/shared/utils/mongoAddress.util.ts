// the host names in a MongoDB address, or null when it is not one
function mongoHosts(address: string) {
    const found = /^mongodb(\+srv)?:\/\/(?:[^@/?#]*@)?([^@/?#]+)(?:[/?][^#]*)?$/.exec(address);
    return found ? { srv: Boolean(found[1]), hosts: found[2].split(",") } : null;
}

/**
 * Whether anyone may connect this address. Only MongoDB Atlas, so the server cannot be pointed at
 * machines on its own network; the platform owner may use any address.
 */
function isAtlasAddress(address: string) {
    const parsed = mongoHosts(address);
    return Boolean(parsed?.srv && parsed.hosts.length === 1 && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.mongodb\.net$/i.test(parsed.hosts[0])
        // proxy options, or encoded spellings of them, would route the connection elsewhere
        && !/\?.*(proxy|%)/i.test(address.slice(address.lastIndexOf("@") + 1)));
}

export { mongoHosts, isAtlasAddress };
