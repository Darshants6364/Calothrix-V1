import Capacitor
import UIKit

class CalothrixViewController: CAPBridgeViewController {
    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .darkContent
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(NativeOAuthPlugin())
    }
}
