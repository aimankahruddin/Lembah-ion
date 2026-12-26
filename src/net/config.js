// Everything about the online rooms that a school or host might want to change.
export const PROTO = 1;              // raise this when messages change, so mixed versions are told to refresh
export const MAX_PLAYERS = 4;
export const PREFIX = 'lembah-ion-1-'; // keeps our room codes apart from other games on the same server
export const SITE = 'https://aimankahruddin.github.io/Lembah-ion/'; // public address of the game, used for invite links from the offline file
/** PeerJS options. undefined = the free public PeerJS server. Set your own server here, e.g. { host, port, path, secure }. */
export const server = () => globalThis.LEMBAH_PEER_SERVER;
