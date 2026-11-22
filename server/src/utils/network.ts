import os from "node:os"

function getLanIp() : string { 
    const interfaces = os.networkInterfaces()
    for (const name of Object.keys(interfaces)) {
        if (/vethernet|wsl|docker|virtual|vmware|vbox/i.test(name)) continue;

        for (const iface of interfaces[name] || []) {
            if (iface.family === "IPv4" && !iface.internal) {
                return iface.address;
            }
        }
    }

    return '127.0.0.1'
}

export default getLanIp