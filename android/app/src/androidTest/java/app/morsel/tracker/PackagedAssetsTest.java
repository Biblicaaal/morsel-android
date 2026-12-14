package app.morsel.tracker;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.InputStream;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class PackagedAssetsTest {
    @Test
    public void shipsOfflineAssets() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("app.morsel.tracker", context.getPackageName());
        String[] assets = {
            "models/mini.onnx", "models/clip.onnx", "models/foods.json",
            "models/clip.bin", "models/mini.bin", "runtime/runtime.wasm",
            "runtime/eng.traineddata", "runtime/worker.js"
        };
        for (String asset : assets) {
            try (InputStream stream = context.getAssets().open("public/" + asset)) {
                assertTrue(asset, stream.read() != -1);
            }
        }
    }
}
