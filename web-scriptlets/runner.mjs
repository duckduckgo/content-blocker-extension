// The build copies these functions into the web scriptlets bundle with Function.prototype.toString,
// so each one may only use its parameters, the other functions here and built-ins.

/**
 * @typedef {object} WebScriptletRule
 * @property {string} scriptlet name of a scriptlet in the bundle
 * @property {unknown[]} [args]
 * @property {string[]} domains hostnames the rule applies to, including subdomains; "*" matches every host
 * @property {string[]} [excludeDomains] hostnames the rule never applies to, including subdomains
 */

/**
 * @param {string} hostname
 * @param {string} domain
 * @returns {boolean} whether hostname is domain or one of its subdomains, or domain is "*"
 */
export function matchesDomain(hostname, domain) {
    return domain === '*' || hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * @param {WebScriptletRule} rule
 * @param {string} hostname
 * @returns {boolean}
 */
export function ruleApplies(rule, hostname) {
    const domains = Array.isArray(rule.domains) ? rule.domains : [];
    const excludeDomains = Array.isArray(rule.excludeDomains) ? rule.excludeDomains : [];
    return domains.some((domain) => matchesDomain(hostname, domain)) && !excludeDomains.some((domain) => matchesDomain(hostname, domain));
}

/**
 * Run each rule's scriptlet when the rule applies to hostname. A scriptlet that throws doesn't stop the others.
 * @param {unknown} rules rules from remote config, passed in by the app
 * @param {Record<string, (...args: unknown[]) => void>} scriptlets
 * @param {string} hostname
 */
export function runRules(rules, scriptlets, hostname) {
    if (!Array.isArray(rules)) {
        return;
    }
    for (const rule of rules) {
        if (!rule || !Object.prototype.hasOwnProperty.call(scriptlets, rule.scriptlet) || !ruleApplies(rule, hostname)) {
            continue;
        }
        try {
            scriptlets[rule.scriptlet](...(Array.isArray(rule.args) ? rule.args : []));
        } catch {
            // Keep running the other rules.
        }
    }
}
