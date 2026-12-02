/*******************************************************************************
    Copyright (C) 2026 Duck Duck Go, Inc.

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with this program.  If not, see {http://www.gnu.org/licenses/}.
*/


// TrafficJunky's popunder sets the opener tab's location to the ad after window.open() of the clicked link,
// so no window.open defense sees the ad URL. Its setup reads this element and does nothing when it is missing.
(() => {
    const removeConfig = () => document.getElementById('popsByTrafficJunky')?.remove();
    new MutationObserver(removeConfig).observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', removeConfig);
})();
