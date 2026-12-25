import Capacitor
import UIKit

class CalothrixViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(NativeOAuthPlugin())
    }
}
