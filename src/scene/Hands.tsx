import * as classic from './classic/Hands'
import * as enhanced from './enhanced/Hands'
import { useClassic } from './look'

export function Hands() { return useClassic() ? <classic.Hands /> : <enhanced.Hands /> }
