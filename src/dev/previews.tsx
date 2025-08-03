import {ComponentPreview, Previews} from "@react-buddy/ide-toolbox";
import {PaletteTree} from "./palette";
import {AssetProvider} from "../contexts/AssetContext.tsx";

const ComponentPreviews = () => {
    return (
        <Previews palette={<PaletteTree/>}>
            <ComponentPreview path="/AssetProvider">
                <AssetProvider>
                    <div>Asset Provider Preview</div>
                </AssetProvider>
            </ComponentPreview>
        </Previews>
    );
};

export default ComponentPreviews;